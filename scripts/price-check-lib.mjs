const APPLE_HOSTS = new Set(["www.apple.com", "apple.com"]);
const PRICE_JUMP_RATIO = 0.25;
const EDU_OR_REFURB = /(?:edu|education|refurbished|refurb|\/us-edu\/)/i;
const IGNORED_PRICE_CONTEXT =
  /(?:trade[- ]?in|\/mo|per month|lease|applecare|education|refurbished|monthly|installment|financ)/i;

export const DEFAULT_PRICE_CHECK_SOURCE = "snapshot";
export const PRICE_CHECK_SOURCES = new Set(["snapshot", "contentful"]);

export function parseArgs(argv = []) {
  const args = {
    dryRun: true,
    help: false,
    apply: false,
    source: DEFAULT_PRICE_CHECK_SOURCE,
    reportJson: "price-check-report.json",
    reportMd: "price-check-report.md",
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      args.help = true;
    } else if (arg === "--dry-run") {
      args.dryRun = true;
      args.apply = false;
    } else if (arg === "--apply") {
      args.apply = true;
      args.dryRun = false;
    } else if (arg === "--source") {
      args.source = argv[i + 1] || args.source;
      i += 1;
    } else if (arg.startsWith("--source=")) {
      args.source = arg.slice("--source=".length) || args.source;
    } else if (arg === "--report-json") {
      args.reportJson = argv[i + 1] || args.reportJson;
      i += 1;
    } else if (arg === "--report-md") {
      args.reportMd = argv[i + 1] || args.reportMd;
      i += 1;
    }
  }

  return args;
}

export function helpText() {
  return `Daily Apple US price check

Usage:
  node scripts/price-check.mjs [--dry-run] [--source=snapshot] [--help]

Reads current catalog products from src/generated/catalog-data.json by default,
fetches each priceSourceUrl on apple.com, and compares the live US
retail/unlocked starting price with the catalog.

Options:
  --dry-run              Report only (default). Never writes to Contentful.
  --apply                Reserved; this script still refuses to modify launchPriceUsd.
  --source=snapshot      Read products from the committed catalog snapshot (default).
  --source=contentful    Opt in to Contentful Delivery or Management API reads.
  --report-json PATH     JSON report path (default: price-check-report.json)
  --report-md PATH       Markdown report path (default: price-check-report.md)
  --help                 Show this help

Environment (only used with --source=contentful):
  VITE_CONTENTFUL_SPACE_ID / CONTENTFUL_SPACE_ID
  VITE_CONTENTFUL_ACCESS_TOKEN / CONTENTFUL_ACCESS_TOKEN
  CONTENTFUL_MANAGEMENT_TOKEN
  VITE_CONTENTFUL_ENVIRONMENT_ID / CONTENTFUL_ENVIRONMENT_ID

Exit codes:
  0  Check completed with no mismatches or anomalies, or skipped because Contentful secrets are missing in opt-in API mode
  1  Price mismatches found
  2  Anomalies found (failed fetch, redirect, conflicting Apple prices, or >25% jump)
`;
}

export function getContentfulConfig(env = {}) {
  const space = env.VITE_CONTENTFUL_SPACE_ID || env.CONTENTFUL_SPACE_ID;
  const deliveryToken = env.VITE_CONTENTFUL_ACCESS_TOKEN || env.CONTENTFUL_ACCESS_TOKEN;
  const managementToken = env.CONTENTFUL_MANAGEMENT_TOKEN;
  const environment = env.VITE_CONTENTFUL_ENVIRONMENT_ID || env.CONTENTFUL_ENVIRONMENT_ID || "master";

  if (!space || (!deliveryToken && !managementToken)) {
    return null;
  }

  return { space, deliveryToken, managementToken, environment };
}

export function parseUsdAmount(value) {
  if (typeof value === "number" && Number.isFinite(value) && value > 0) {
    return Math.round(value);
  }

  if (typeof value !== "string") {
    return null;
  }

  const match = value.replace(/,/g, "").match(/(\d+(?:\.\d+)?)/);
  if (!match) {
    return null;
  }

  const amount = Number(match[1]);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null;
}

function decodeHtml(value) {
  return String(value || "")
    .replace(/&nbsp;/g, " ")
    .replace(/&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\u00a0/g, " ");
}

function extractJsonLd(html) {
  const blocks = [];
  const pattern = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match = pattern.exec(html);
  while (match) {
    try {
      blocks.push(JSON.parse(match[1]));
    } catch {
      // Ignore malformed structured data and keep scanning the page.
    }
    match = pattern.exec(html);
  }
  return blocks;
}

function flattenJsonLd(nodes, into = []) {
  for (const node of nodes) {
    if (!node) {
      continue;
    }
    if (Array.isArray(node)) {
      flattenJsonLd(node, into);
      continue;
    }
    into.push(node);
    if (Array.isArray(node["@graph"])) {
      flattenJsonLd(node["@graph"], into);
    }
  }
  return into;
}

function extractSkuPrices(html) {
  const items = [];
  const pattern = /"price"\s*:\s*\{\s*"fullPrice"\s*:\s*([0-9.]+)[\s\S]{0,240}?"name"\s*:\s*"([^"]+)"/g;
  let match = pattern.exec(html);
  while (match) {
    items.push({ amount: parseUsdAmount(match[1]), name: decodeHtml(match[2]), source: "sku-fullPrice" });
    match = pattern.exec(html);
  }
  return items.filter((item) => item.amount);
}

function extractBalancedObject(source, startIndex) {
  if (source[startIndex] !== "{") {
    return null;
  }

  let depth = 0;
  for (let index = startIndex; index < source.length; index += 1) {
    const char = source[index];
    if (char === "{") {
      depth += 1;
    } else if (char === "}") {
      depth -= 1;
      if (depth === 0) {
        return source.slice(startIndex, index + 1);
      }
    }
  }

  return null;
}

function extractPriceMap(html) {
  const items = [];
  let searchFrom = 0;

  while (searchFrom < html.length) {
    const start = html.indexOf('"prices":{', searchFrom);
    if (start < 0) {
      break;
    }

    const objectStart = start + '"prices":'.length;
    const blob = extractBalancedObject(html, objectStart);
    searchFrom = objectStart + 1;
    if (!blob) {
      continue;
    }

    try {
      const prices = JSON.parse(blob);
      for (const [name, value] of Object.entries(prices)) {
        if (value && typeof value === "object" && value.amount != null) {
          items.push({ amount: parseUsdAmount(value.amount), name, source: "prices-map" });
        }
      }
    } catch {
      const pattern = /"([^"]+)"\s*:\s*\{\s*"amount"\s*:\s*([0-9.]+)/g;
      let match = pattern.exec(blob);
      while (match) {
        items.push({ amount: parseUsdAmount(match[2]), name: match[1], source: "prices-map" });
        match = pattern.exec(blob);
      }
    }
  }

  return items.filter((item) => item.amount);
}

function extractJsonLdOffers(html) {
  const products = [];
  for (const node of flattenJsonLd(extractJsonLd(html))) {
    if (node["@type"] === "Product") {
      const offers = Array.isArray(node.offers) ? node.offers : node.offers ? [node.offers] : [];
      for (const offer of offers) {
        products.push({
          name: decodeHtml(node.name || ""),
          lowPrice: parseUsdAmount(offer.lowPrice ?? offer.price),
          highPrice: parseUsdAmount(offer.highPrice),
          price: parseUsdAmount(offer.price),
          currency: offer.priceCurrency || null,
        });
      }
    }

    if (node["@type"] === "ProductGroup" && Array.isArray(node.hasVariant)) {
      for (const variant of node.hasVariant) {
        const offer = Array.isArray(variant.offers) ? variant.offers[0] : variant.offers;
        products.push({
          name: decodeHtml(variant.name || node.name || ""),
          lowPrice: parseUsdAmount(offer?.price ?? offer?.lowPrice),
          highPrice: parseUsdAmount(offer?.highPrice),
          price: parseUsdAmount(offer?.price),
          currency: offer?.priceCurrency || null,
          variant: true,
        });
      }
    }
  }
  return products;
}

export function getProductMatchTokens(product = {}) {
  const name = `${product.productName || product.name || ""} ${product.slug || ""}`.toLowerCase();
  const size = name.match(/(\d+)\s*-?\s*inch/);
  const chips = [...name.matchAll(/\bm(\d+)(?:[\s-]*(pro|max|ultra))?\b/g)].map(
    (match) => `m${match[1]}${match[2] ? match[2] : ""}`,
  );
  const uniqueChips = [...new Set(chips)].filter((chip) => {
    if (/pro|max|ultra/.test(chip)) {
      return true;
    }
    return !chips.some((other) => other !== chip && other.startsWith(chip));
  });

  return {
    sizeInch: size ? size[1] : null,
    chips: uniqueChips,
    wantsProMax: /\bpro max\b/.test(name),
    wantsPlus: /\bplus\b/.test(name),
    wantsPro: /\biphone\b/.test(name) && /\bpro\b/.test(name) && !/\bpro max\b/.test(name),
    isIphone: /\biphone\b/.test(name),
    wifiPreferred: /\bipad\b/.test(name),
    wantsUsbC: /\busb-?c\b/.test(name),
    wantsPencilPro: /\bpencil pro\b/.test(name),
  };
}

function candidateMatchesProduct(candidateName, tokens) {
  const name = decodeHtml(candidateName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ");
  const compact = name.replace(/\s+/g, "");

  if (tokens.sizeInch) {
    const sizeOk =
      name.includes(`${tokens.sizeInch} inch`) ||
      compact.includes(`${tokens.sizeInch}inch`) ||
      name.includes(`${tokens.sizeInch}inch`);
    if (!sizeOk && /\d+\s*-?\s*inch|\d+inch/.test(candidateName.toLowerCase())) {
      return false;
    }
    if (!sizeOk && tokens.sizeInch && /inch/.test(candidateName.toLowerCase())) {
      return false;
    }
    if (!sizeOk && /\d+inch/.test(compact) === false && tokens.sizeInch && candidateName.includes("inch")) {
      return false;
    }
    if (tokens.sizeInch && /(?:^|[^0-9])\d+inch/.test(compact) && !compact.includes(`${tokens.sizeInch}inch`)) {
      return false;
    }
  }

  if (tokens.isIphone) {
    if (tokens.wantsProMax && !/pro max/.test(name)) {
      return false;
    }
    if (!tokens.wantsProMax && /pro max/.test(name)) {
      return false;
    }
    if (tokens.wantsPlus && !/\bplus\b/.test(name)) {
      return false;
    }
    if (!tokens.wantsPlus && /\bplus\b/.test(name)) {
      return false;
    }
    if (tokens.wantsPro && !/\bpro\b/.test(name)) {
      return false;
    }
    if (!tokens.wantsPro && !tokens.wantsProMax && /\bpro\b/.test(name)) {
      return false;
    }
  }

  if (tokens.wantsUsbC && !/usb\s*c/.test(name)) {
    return false;
  }
  if (tokens.wantsPencilPro && !/pencil pro/.test(name)) {
    return false;
  }
  if (/pencil/.test(name) && /tips/.test(name)) {
    return false;
  }

  if (tokens.chips.length > 0) {
    const candidateChips = [
      ...decodeHtml(candidateName)
        .toLowerCase()
        .matchAll(/\bm(\d+)(pro|max|ultra)?\b/g),
    ].map((match) => `m${match[1]}${match[2] || ""}`);
    if (candidateChips.length > 0) {
      const wanted = new Set(tokens.chips);
      const family = new Set(tokens.chips.map((chip) => chip.replace(/(pro|max|ultra)$/, "")));
      const matched = candidateChips.some(
        (chip) =>
          wanted.has(chip) ||
          (wanted.has(chip.replace(/(pro|max|ultra)$/, "")) &&
            family.has(chip.replace(/(pro|max|ultra)$/, "")) &&
            tokens.chips.some(
              (wantedChip) =>
                wantedChip.startsWith(chip) || chip.startsWith(wantedChip.replace(/(pro|max|ultra)$/, "")),
            )),
      );
      const exact = candidateChips.some((chip) => wanted.has(chip));
      const familyMatch = candidateChips.some((chip) => family.has(chip.replace(/(pro|max|ultra)$/, "")));
      if (tokens.chips.some((chip) => /pro|max|ultra/.test(chip))) {
        if (!exact && !candidateChips.some((chip) => tokens.chips.includes(chip))) {
          return false;
        }
      } else if (!familyMatch && candidateChips.length > 0) {
        return false;
      }
      void matched;
    }
  }

  if (tokens.wifiPreferred && /cellular/.test(name) && /wi fi|wifi/.test(name) === false) {
    return false;
  }

  return true;
}

function uniqueAmounts(values) {
  return [...new Set(values.filter((value) => Number.isInteger(value) && value > 0))].sort((a, b) => a - b);
}

export function parseApplePricePage(html, product = {}) {
  const source = String(html || "");
  const tokens = getProductMatchTokens(product);
  const skuPrices = extractSkuPrices(source);
  const mapPrices = extractPriceMap(source);
  const jsonLd = extractJsonLdOffers(source);
  const connectivityDiscount = /connectivity discount/i.test(source);

  const structuredCandidates = [
    ...skuPrices,
    ...mapPrices,
    ...jsonLd
      .filter((item) => item.variant)
      .map((item) => ({
        amount: item.price ?? item.lowPrice,
        name: item.name,
        source: "jsonld-variant",
      })),
  ];
  const namedCandidates = (
    structuredCandidates.length > 0
      ? structuredCandidates
      : jsonLd.map((item) => ({
          amount: item.price ?? item.lowPrice,
          name: item.name,
          source: "jsonld-product",
        }))
  ).filter((item) => item.amount && item.name && !IGNORED_PRICE_CONTEXT.test(item.name));

  const matchingNamed = namedCandidates.filter((item) => candidateMatchesProduct(item.name, tokens));
  const pool = matchingNamed.length > 0 ? matchingNamed : namedCandidates;
  const standardAmounts = uniqueAmounts(pool.map((item) => item.amount));

  const matchingJsonLd = jsonLd.filter(
    (item) => !item.variant && candidateMatchesProduct(item.name || product.productName || "", tokens),
  );
  const jsonLdForProduct =
    matchingJsonLd.length > 0
      ? matchingJsonLd
      : jsonLd.filter((item) => !item.variant).length === 1
        ? jsonLd.filter((item) => !item.variant)
        : [];

  let standardPriceUsd = standardAmounts[0] ?? null;
  if (standardPriceUsd == null) {
    const jsonLdLows = uniqueAmounts(jsonLdForProduct.map((item) => item.price ?? item.lowPrice));
    standardPriceUsd = jsonLdLows[0] ?? null;
  }

  let carrierActivatedPriceUsd = null;
  const advertisedLows = uniqueAmounts(jsonLdForProduct.map((item) => item.lowPrice).filter(Boolean));
  if (tokens.isIphone && standardPriceUsd && advertisedLows[0] && advertisedLows[0] < standardPriceUsd) {
    carrierActivatedPriceUsd = advertisedLows[0];
  }

  if (tokens.isIphone && standardPriceUsd && !carrierActivatedPriceUsd) {
    const currentPriceMatches = [...source.matchAll(/"currentPrice"\s*:\s*\{\s*"amount"\s*:\s*"\$([0-9,.]+)"/g)]
      .map((match) => parseUsdAmount(match[1]))
      .filter((amount) => amount && amount < standardPriceUsd && standardPriceUsd - amount <= 50);
    if (currentPriceMatches.length > 0 && connectivityDiscount) {
      carrierActivatedPriceUsd = Math.min(...currentPriceMatches);
    }
  }

  const conflicts = [];
  const jsonLdLow = uniqueAmounts(jsonLdForProduct.map((item) => item.lowPrice ?? item.price))[0];
  const jsonLdName = jsonLdForProduct[0]?.name || "";
  const jsonLdLooksSpecific =
    jsonLdForProduct.length === 1 &&
    (!tokens.sizeInch || jsonLdName.toLowerCase().includes(`${tokens.sizeInch}`)) &&
    (tokens.chips.length === 0 ||
      tokens.chips.some((chip) => jsonLdName.toLowerCase().includes(chip.replace(/(pro|max|ultra)$/, ""))));
  if (
    jsonLdLooksSpecific &&
    jsonLdLow &&
    standardPriceUsd &&
    jsonLdLow !== standardPriceUsd &&
    jsonLdLow !== carrierActivatedPriceUsd
  ) {
    conflicts.push(`Apple JSON-LD price ${jsonLdLow} USD disagrees with parsed starting price ${standardPriceUsd} USD`);
  }

  return {
    standardPriceUsd,
    carrierActivatedPriceUsd,
    candidateAmounts: standardAmounts,
    conflicts,
    evidence: {
      skuCount: skuPrices.length,
      mapCount: mapPrices.length,
      jsonLdCount: jsonLd.length,
      matchedCount: matchingNamed.length,
      connectivityDiscount,
    },
  };
}

export function isAppleUsStoreUrl(url) {
  try {
    const parsed = new URL(url);
    return APPLE_HOSTS.has(parsed.hostname) && !EDU_OR_REFURB.test(parsed.href);
  } catch {
    return false;
  }
}

function normalizeStorePath(pathname) {
  let decoded = pathname;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    decoded = pathname;
  }

  return decoded.replace(/[\u2010-\u2015\u2212]/g, "-").replace(/\/$/, "");
}

export function detectFetchAnomaly({ requestedUrl, finalUrl, status, redirected }) {
  if (!requestedUrl || !isAppleUsStoreUrl(requestedUrl)) {
    return "priceSourceUrl is missing or is not an Apple US store URL";
  }
  if (!status || status >= 400) {
    return `Apple page fetch failed with status ${status || "unknown"}`;
  }
  if (!finalUrl || !isAppleUsStoreUrl(finalUrl)) {
    return `Apple page redirected away from the US store (${finalUrl || "unknown"})`;
  }

  const requested = new URL(requestedUrl);
  const final = new URL(finalUrl);
  if (redirected && normalizeStorePath(requested.pathname) !== normalizeStorePath(final.pathname)) {
    const requestedLeaf = normalizeStorePath(requested.pathname).split("/").filter(Boolean).pop();
    const finalLeaf = normalizeStorePath(final.pathname).split("/").filter(Boolean).pop();
    if (!finalLeaf || (requestedLeaf && requestedLeaf !== finalLeaf)) {
      return `Apple page redirected from ${requested.pathname} to ${final.pathname}`;
    }
  }

  return null;
}

export function detectPriceAnomalies({ contentfulPrice, livePrice, conflicts = [] }) {
  const anomalies = [...conflicts];

  if (livePrice == null) {
    anomalies.push("Could not extract a standard US starting price from the Apple page");
  }

  if (contentfulPrice && livePrice) {
    const jump = Math.abs(livePrice - contentfulPrice) / contentfulPrice;
    if (jump > PRICE_JUMP_RATIO) {
      anomalies.push(`Live price ${livePrice} differs from Contentful ${contentfulPrice} by more than 25%`);
    }
  }

  return anomalies;
}

export function compareProductPrices(product, live) {
  const fields = product.fields || product;
  const contentfulCurrent = parseUsdAmount(fields.currentPriceUsd) ?? parseUsdAmount(fields.startingPrice);
  const contentfulCarrier = parseUsdAmount(fields.carrierActivatedPriceUsd);
  const mismatches = [];

  if (live.standardPriceUsd != null && contentfulCurrent != null && live.standardPriceUsd !== contentfulCurrent) {
    mismatches.push({
      field: "currentPriceUsd",
      contentful: contentfulCurrent,
      live: live.standardPriceUsd,
    });
  }

  if ((live.carrierActivatedPriceUsd ?? null) !== (contentfulCarrier ?? null)) {
    if (live.carrierActivatedPriceUsd != null || contentfulCarrier != null) {
      mismatches.push({
        field: "carrierActivatedPriceUsd",
        contentful: contentfulCarrier,
        live: live.carrierActivatedPriceUsd ?? null,
      });
    }
  }

  return {
    mismatches,
    launchPriceUsd: parseUsdAmount(fields.launchPriceUsd),
    immutableLaunchPrice: true,
  };
}

export function buildReports(result) {
  const json = `${JSON.stringify(result, null, 2)}\n`;
  const lines = [
    "# Apple US price check",
    "",
    `- Mode: ${result.mode}`,
    `- Source: ${result.source || "snapshot"}`,
    `- Checked at: ${result.checkedAt}`,
    `- Status: ${result.status}`,
    `- Current products: ${result.summary.currentProducts}`,
    `- Matched: ${result.summary.matched}`,
    `- Mismatches: ${result.summary.mismatches}`,
    `- Anomalies: ${result.summary.anomalies}`,
    `- Skipped: ${result.summary.skipped}`,
    "",
  ];

  if (result.skipReason) {
    lines.push(`Skipped: ${result.skipReason}`, "");
  }

  if (result.products.length > 0) {
    lines.push("| Product | Contentful | Live | Carrier | Result |", "| --- | ---: | ---: | ---: | --- |");
    for (const product of result.products) {
      lines.push(
        `| ${product.name} | ${product.contentfulCurrent ?? "—"} | ${product.liveCurrent ?? "—"} | ${product.liveCarrier ?? "—"} | ${product.result} |`,
      );
    }
    lines.push("");
  }

  const flagged = result.products.filter((product) => product.anomalies.length > 0 || product.mismatches.length > 0);
  if (flagged.length > 0) {
    lines.push("## Flags", "");
    for (const product of flagged) {
      lines.push(`### ${product.name}`);
      for (const mismatch of product.mismatches) {
        lines.push(
          `- Mismatch ${mismatch.field}: Contentful ${mismatch.contentful ?? "—"} vs Apple ${mismatch.live ?? "—"}`,
        );
      }
      for (const anomaly of product.anomalies) {
        lines.push(`- Anomaly: ${anomaly}`);
      }
      lines.push("");
    }
  }

  lines.push("Launch prices (`launchPriceUsd`) are never modified.", "");
  return { json, markdown: `${lines.join("\n")}` };
}

export function summarizeStatus({ skipped, mismatches, anomalies }) {
  if (skipped) {
    return { status: "skipped", exitCode: 0 };
  }
  if (anomalies > 0) {
    return { status: "anomalies", exitCode: 2 };
  }
  if (mismatches > 0) {
    return { status: "mismatches", exitCode: 1 };
  }
  return { status: "ok", exitCode: 0 };
}
