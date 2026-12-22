import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { catalogProductsFromSnapshot, validateDealsData } from "../scripts/deals-lib.mjs";
import { validateDealsFiles } from "../scripts/validate-deals.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const catalogProducts = [
  { fields: { slug: "macbook-air-13-inch-m5", productName: "MacBook Air 13-inch (M5)" } },
];

function baseDeal(overrides = {}) {
  return {
    dealId: "apple-refurbished-us:FDH74LL/A:refurbished:US",
    productSlug: "macbook-air-13-inch-m5",
    retailerId: "apple-refurbished-us",
    region: "US",
    currency: "USD",
    condition: "refurbished",
    currentPrice: 1099,
    referencePrice: 1299,
    savingsAmount: 200,
    savingsPercent: 15.4,
    directUrl: "https://www.apple.com/shop/product/fdh74ll/a/example-product",
    verifiedAt: "2026-12-22T06:16:17.030Z",
    status: "active",
    priceHistoryKey: "apple-refurbished-us:FDH74LL/A:refurbished:US",
    historicalLowest: false,
    ...overrides,
  };
}

const retailersFile = {
  retailers: [{ retailerId: "apple-refurbished-us" }],
};
const affiliatesFile = {
  programs: [{ programId: "best-buy-us", status: "not-applied", linkTemplate: null, partnerTag: null }],
};

test("committed deal files pass validation against the catalog snapshot", async () => {
  const result = await validateDealsFiles();
  assert.equal(result.ok, true, result.errors.join("\n"));
});

test("validate-deals fails for unknown slugs, missing fields, placeholder domains, and fake historical lows", () => {
  const unknown = validateDealsData({
    dealsFile: { deals: [baseDeal({ productSlug: "not-a-real-product" })] },
    retailersFile,
    affiliatesFile,
    priceHistoryFile: { series: {} },
    catalogProducts,
  });
  assert.equal(unknown.ok, false);
  assert.match(unknown.errors.join("\n"), /unknown productSlug/);

  const missing = validateDealsData({
    dealsFile: { deals: [baseDeal({ verifiedAt: "", directUrl: "" })] },
    retailersFile,
    affiliatesFile,
    priceHistoryFile: { series: {} },
    catalogProducts,
  });
  assert.equal(missing.ok, false);
  assert.match(missing.errors.join("\n"), /missing verifiedAt/);
  assert.match(missing.errors.join("\n"), /missing directUrl/);

  const placeholder = validateDealsData({
    dealsFile: { deals: [baseDeal({ directUrl: "https://example.com/deal" })] },
    retailersFile,
    affiliatesFile,
    priceHistoryFile: { series: {} },
    catalogProducts,
  });
  assert.equal(placeholder.ok, false);
  assert.match(placeholder.errors.join("\n"), /placeholder or example domain/);

  const savings = validateDealsData({
    dealsFile: { deals: [baseDeal({ currentPrice: 1299, referencePrice: 1299, savingsAmount: 0, savingsPercent: 0 })] },
    retailersFile,
    affiliatesFile,
    priceHistoryFile: { series: {} },
    catalogProducts,
  });
  assert.equal(savings.ok, false);
  assert.match(savings.errors.join("\n"), /non-positive savings/);

  const historical = validateDealsData({
    dealsFile: { deals: [baseDeal({ historicalLowest: true })] },
    retailersFile,
    affiliatesFile,
    priceHistoryFile: { series: { "apple-refurbished-us:FDH74LL/A:refurbished:US": [{ date: "2026-12-22" }] } },
    catalogProducts,
  });
  assert.equal(historical.ok, false);
  assert.match(historical.errors.join("\n"), /historical lowest/);
});

test("deal scripts and browser modules never call the Contentful CDA", async () => {
  const files = [
    "scripts/sync-deals.mjs",
    "scripts/validate-deals.mjs",
    "scripts/deals-lib.mjs",
    "scripts/build-deals-snapshot.mjs",
    "src/Deals.jsx",
    "src/dealsSnapshot.js",
  ];

  for (const file of files) {
    const source = await readFile(join(root, file), "utf8");
    assert.doesNotMatch(source, /cdn\.contentful\.com/);
    assert.doesNotMatch(source, /VITE_CONTENTFUL_ACCESS_TOKEN/);
  }

  const catalog = JSON.parse(await readFile(join(root, "src/generated/catalog-data.json"), "utf8"));
  assert.ok(catalogProductsFromSnapshot(catalog).length > 0);
});
