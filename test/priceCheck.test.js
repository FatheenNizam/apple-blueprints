import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  compareProductPrices,
  detectFetchAnomaly,
  detectPriceAnomalies,
  getContentfulConfig,
  parseApplePricePage,
  parseArgs,
  parseUsdAmount,
  summarizeStatus,
} from "../scripts/price-check-lib.mjs";
import { loadCatalogProducts, runPriceCheck } from "../scripts/price-check.mjs";
import { DEFAULT_SNAPSHOT_PATH } from "../scripts/read-catalog-snapshot.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const IPHONE_16_HTML = `
<script type="application/ld+json">
{"@type":"Product","name":"iPhone 16","offers":[{"@type":"AggregateOffer","lowPrice":799.00,"highPrice":829.00,"priceCurrency":"USD"}]}
</script>
<p>Connectivity discounts are reflected in the advertised price of select iPhone models.</p>
<script>
{"products":[{"price":{"fullPrice":829.00},"name":"iPhone 16 128GB Pink"},{"price":{"fullPrice":829.00},"name":"iPhone 16 128GB White"},{"price":{"fullPrice":929.00},"name":"iPhone 16 256GB Pink"}]}
{"currentPrice":{"amount":"$799.00"}}
{"currentPrice":{"amount":"$829.00"}}
</script>
<p>or $33.29/mo. for 24 mo.</p>
<p>Save up to $799 with an eligible trade-in</p>
`;

const MACBOOK_AIR_HTML = `
<script type="application/ld+json">
{"@type":"Product","name":"MacBook Air","offers":[{"@type":"AggregateOffer","lowPrice":1299.00,"highPrice":3719.00,"priceCurrency":"USD"}]}
</script>
<script>
{"prices":{"13inch-starlight-10-8":{"amount":1299.00},"13inch-silver-10-10":{"amount":1399.00},"15inch-midnight-10-10":{"amount":1499.00}}}
</script>
<p>From $1,299</p>
<p>Education pricing available</p>
`;

test("CLI defaults to dry-run snapshot reads and supports --help", () => {
  assert.deepEqual(parseArgs([]), {
    dryRun: true,
    help: false,
    apply: false,
    source: "snapshot",
    reportJson: "price-check-report.json",
    reportMd: "price-check-report.md",
  });
  assert.equal(parseArgs(["--help"]).help, true);
  assert.equal(parseArgs(["--dry-run"]).dryRun, true);
  assert.equal(parseArgs(["--source=contentful"]).source, "contentful");
  assert.equal(parseArgs(["--source", "contentful"]).source, "contentful");
});

test("USD parser reads whole-dollar Apple amounts and ignores empty values", () => {
  assert.equal(parseUsdAmount("$1,299.00"), 1299);
  assert.equal(parseUsdAmount(829), 829);
  assert.equal(parseUsdAmount("799"), 799);
  assert.equal(parseUsdAmount(""), null);
  assert.equal(parseUsdAmount(null), null);
});

test("iPhone parser keeps the unlocked price and records the carrier-activated price", () => {
  const parsed = parseApplePricePage(IPHONE_16_HTML, {
    productName: "iPhone 16",
    slug: "iphone-16",
  });
  assert.equal(parsed.standardPriceUsd, 829);
  assert.equal(parsed.carrierActivatedPriceUsd, 799);
  assert.deepEqual(parsed.conflicts, []);
});

test("MacBook Air parser selects the matching screen size and ignores education copy", () => {
  const thirteen = parseApplePricePage(MACBOOK_AIR_HTML, {
    productName: "MacBook Air 13-inch (M5)",
    slug: "macbook-air-13-inch-m5",
  });
  const fifteen = parseApplePricePage(MACBOOK_AIR_HTML, {
    productName: "MacBook Air 15-inch (M5)",
    slug: "macbook-air-15-inch-m5",
  });
  assert.equal(thirteen.standardPriceUsd, 1299);
  assert.equal(fifteen.standardPriceUsd, 1499);
  assert.equal(thirteen.carrierActivatedPriceUsd, null);
});

test("MacBook Pro parser distinguishes screen size and chip family", () => {
  const html = `
    <script type="application/ld+json">
    {"@type":"Product","name":"MacBook Pro","offers":[{"@type":"AggregateOffer","lowPrice":1999.00,"highPrice":5149.00,"priceCurrency":"USD"}]}
    </script>
    <script>
    {"prices":{"14inch-silver-standard-m6-12-12":{"amount":1999.00},"14inch-spaceblack-standard-m5pro-15-16":{"amount":2499.00},"16inch-silver-standard-m5pro-18-20":{"amount":2999.00}}}
    </script>
  `;
  assert.equal(
    parseApplePricePage(html, { productName: "MacBook Pro 14-inch (M6)", slug: "macbook-pro-14-inch-m6" })
      .standardPriceUsd,
    1999,
  );
  assert.equal(
    parseApplePricePage(html, {
      productName: "MacBook Pro 14-inch (M5 Pro / M5 Max)",
      slug: "macbook-pro-14-inch-m5-pro-m5-max",
    }).standardPriceUsd,
    2499,
  );
  assert.equal(
    parseApplePricePage(html, {
      productName: "MacBook Pro 16-inch (M5 Pro / M5 Max)",
      slug: "macbook-pro-16-inch-m5-pro-m5-max",
    }).standardPriceUsd,
    2999,
  );
});

test("shared accessory pages match the named product instead of cheaper add-ons", () => {
  const html = `
    <script type="application/ld+json">
    {"@type":"Product","name":"Apple Pencil Pro","offers":[{"@type":"Offer","price":129.00,"priceCurrency":"USD"}]}
    </script>
    <script type="application/ld+json">
    {"@type":"Product","name":"Apple Pencil (USB-C)","offers":[{"@type":"Offer","price":79.00,"priceCurrency":"USD"}]}
    </script>
    <script type="application/ld+json">
    {"@type":"Product","name":"Apple Pencil Tips - 4 pack","offers":[{"@type":"Offer","price":19.00,"priceCurrency":"USD"}]}
    </script>
  `;
  assert.equal(
    parseApplePricePage(html, { productName: "Apple Pencil (USB-C)", slug: "apple-pencil-usb-c" }).standardPriceUsd,
    79,
  );
});

test("anomaly detector flags failed fetches, redirects, conflicts, and large jumps", () => {
  assert.equal(
    detectFetchAnomaly({
      requestedUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      finalUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      status: 200,
      redirected: false,
    }),
    null,
  );
  assert.match(
    detectFetchAnomaly({
      requestedUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      finalUrl: "https://www.apple.com/",
      status: 200,
      redirected: true,
    }),
    /redirected/,
  );
  assert.equal(
    detectFetchAnomaly({
      requestedUrl:
        "https://www.apple.com/shop/product/mwr03ll/a/magic-keyboard-for-ipad-pro-11-inch-m5-us-english-white",
      finalUrl:
        "https://www.apple.com/shop/product/mwr03ll/a/magic-keyboard-for-ipad-pro-11%E2%80%91inch-m5-us-english-white",
      status: 200,
      redirected: true,
    }),
    null,
  );
  assert.match(
    detectFetchAnomaly({
      requestedUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      finalUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      status: 503,
      redirected: false,
    }),
    /failed/,
  );
  assert.deepEqual(detectPriceAnomalies({ contentfulPrice: 829, livePrice: 829, conflicts: [] }), []);
  assert.match(detectPriceAnomalies({ contentfulPrice: 829, livePrice: 1299, conflicts: [] })[0], /more than 25%/);
  assert.match(
    detectPriceAnomalies({
      contentfulPrice: 829,
      livePrice: 829,
      conflicts: ["Conflicting starting prices on Apple page: 799, 829"],
    })[0],
    /Conflicting/,
  );
});

test("price comparison never proposes a launchPriceUsd change", () => {
  const comparison = compareProductPrices(
    {
      currentPriceUsd: 829,
      launchPriceUsd: 799,
      carrierActivatedPriceUsd: 799,
    },
    { standardPriceUsd: 849, carrierActivatedPriceUsd: 819 },
  );
  assert.equal(comparison.immutableLaunchPrice, true);
  assert.equal(comparison.launchPriceUsd, 799);
  assert.deepEqual(
    comparison.mismatches.map((item) => item.field),
    ["currentPriceUsd", "carrierActivatedPriceUsd"],
  );
  assert.equal(
    comparison.mismatches.some((item) => item.field === "launchPriceUsd"),
    false,
  );
});

function applePageResponse(url, html) {
  return {
    ok: true,
    status: 200,
    url,
    redirected: false,
    text: async () => html,
  };
}

function currentProductFixture(overrides = {}) {
  return {
    sys: { id: "product-iphone-16" },
    fields: {
      slug: "iphone-16",
      productName: "iPhone 16",
      availability: "current",
      currentPriceUsd: 829,
      launchPriceUsd: 799,
      carrierActivatedPriceUsd: 799,
      priceSourceUrl: "https://www.apple.com/shop/buy-iphone/iphone-16",
      ...overrides,
    },
  };
}

async function writeFixtureSnapshot(products) {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-price-check-"));
  const snapshotPath = join(dir, "catalog-data.json");
  await writeFile(snapshotPath, `${JSON.stringify({ products: { items: products } }, null, 2)}\n`, "utf8");
  return snapshotPath;
}

test("default price check loads src/generated/catalog-data.json without Contentful credentials", async () => {
  assert.equal(DEFAULT_SNAPSHOT_PATH.endsWith("src/generated/catalog-data.json"), true);
  const snapshot = JSON.parse(await readFile(DEFAULT_SNAPSHOT_PATH, "utf8"));
  const currentCount = snapshot.products.items.filter((entry) => entry.fields?.availability === "current").length;
  const calls = [];

  const outcome = await runPriceCheck({
    env: {
      VITE_CONTENTFUL_SPACE_ID: "should-not-be-used",
      VITE_CONTENTFUL_ACCESS_TOKEN: "should-not-be-used",
      CONTENTFUL_MANAGEMENT_TOKEN: "should-not-be-used",
    },
    argv: ["--dry-run"],
    writeReports: false,
    fetchImpl: async (url) => {
      const href = String(url);
      calls.push(href);
      if (/contentful\.com/i.test(href)) {
        throw new Error(`Contentful network call is not allowed by default: ${href}`);
      }
      return applePageResponse(href, IPHONE_16_HTML);
    },
  });

  assert.equal(getContentfulConfig({}), null);
  assert.equal(outcome.result.source, "snapshot");
  assert.notEqual(outcome.result.status, "skipped");
  assert.equal(outcome.result.summary.currentProducts, currentCount);
  assert.equal(currentCount > 0, true);
  assert.equal(calls.length > 0, true);
  assert.equal(
    calls.every((href) => !/contentful\.com/i.test(href)),
    true,
  );
  assert.equal(
    outcome.result.products.every((product) => product.launchPriceUsd != null || product.slug),
    true,
  );
});

test("snapshot price check preserves unlocked pricing comparison and launchPriceUsd", async () => {
  const snapshotPath = await writeFixtureSnapshot([
    currentProductFixture(),
    {
      sys: { id: "discontinued" },
      fields: { slug: "iphone-15", productName: "iPhone 15", availability: "discontinued" },
    },
  ]);
  const calls = [];

  const outcome = await runPriceCheck({
    env: {},
    argv: ["--dry-run"],
    writeReports: false,
    snapshotPath,
    fetchImpl: async (url) => {
      const href = String(url);
      calls.push(href);
      if (/contentful\.com/i.test(href)) {
        throw new Error(`Contentful network call is not allowed: ${href}`);
      }
      return applePageResponse(href, IPHONE_16_HTML);
    },
  });

  assert.deepEqual(calls, ["https://www.apple.com/shop/buy-iphone/iphone-16"]);
  assert.equal(outcome.result.source, "snapshot");
  assert.equal(outcome.result.summary.currentProducts, 1);
  assert.equal(outcome.result.products[0].liveCurrent, 829);
  assert.equal(outcome.result.products[0].liveCarrier, 799);
  assert.equal(outcome.result.products[0].launchPriceUsd, 799);
  assert.equal(outcome.result.products[0].result, "matched");
  assert.equal(outcome.exitCode, 0);
  assert.match(outcome.reports.markdown, /launchPriceUsd/);
});

test("opt-in Contentful mode still skips when secrets are missing", async () => {
  const outcome = await runPriceCheck({
    env: {},
    argv: ["--dry-run", "--source=contentful"],
    writeReports: false,
    fetchImpl: async () => {
      throw new Error("network should not run without credentials");
    },
  });
  assert.equal(outcome.exitCode, 0);
  assert.equal(outcome.result.status, "skipped");
  assert.equal(outcome.result.source, "contentful");
  assert.equal(summarizeStatus({ skipped: true, mismatches: 0, anomalies: 0 }).exitCode, 0);
});

test("opt-in Contentful mode reads the Delivery API only when requested", async () => {
  const calls = [];
  const catalog = await loadCatalogProducts({
    source: "contentful",
    env: {
      CONTENTFUL_SPACE_ID: "space",
      CONTENTFUL_ACCESS_TOKEN: "token",
      CONTENTFUL_ENVIRONMENT_ID: "master",
    },
    fetchImpl: async (url) => {
      calls.push(String(url));
      return {
        ok: true,
        status: 200,
        json: async () => ({ items: [currentProductFixture()] }),
      };
    },
  });

  assert.equal(catalog.skipped, false);
  assert.equal(catalog.source, "contentful");
  assert.equal(catalog.entries.length, 1);
  assert.equal(calls.length, 1);
  assert.match(calls[0], /^https:\/\/cdn\.contentful\.com\//);
});

test("daily price-check workflow does not inject Contentful credentials", async () => {
  const workflow = await readFile(join(root, ".github/workflows/price-check.yml"), "utf8");
  assert.match(workflow, /node scripts\/price-check\.mjs --dry-run/);
  assert.doesNotMatch(workflow, /CONTENTFUL/);
  assert.doesNotMatch(workflow, /--source=contentful/);
});
