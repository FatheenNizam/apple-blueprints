import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export const CATALOG_SNAPSHOT_PATH = resolve(ROOT, "src/generated/catalog-data.json");
export const RETAILERS_PATH = resolve(ROOT, "src/data/retailers.json");
export const AFFILIATES_PATH = resolve(ROOT, "src/data/affiliates.json");
export const DEALS_PATH = resolve(ROOT, "src/data/deals.json");
export const PRICE_HISTORY_PATH = resolve(ROOT, "src/data/price-history.json");
export const GENERATED_DEALS_PATH = resolve(ROOT, "src/generated/deals-data.json");
export const PUBLIC_DEALS_PATH = resolve(ROOT, "public/deals-data.json");

export const APPLE_REFURBISHED_CATEGORIES = [
  { id: "mac", url: "https://www.apple.com/shop/refurbished/mac" },
  { id: "ipad", url: "https://www.apple.com/shop/refurbished/ipad" },
  { id: "iphone", url: "https://www.apple.com/shop/refurbished/iphone" },
  { id: "watch", url: "https://www.apple.com/shop/refurbished/watch" },
  { id: "appletv", url: "https://www.apple.com/shop/refurbished/appletv" },
  { id: "homepod", url: "https://www.apple.com/shop/refurbished/homepod" },
];

export const USER_AGENT =
  "Mozilla/5.0 (compatible; AppleBlueprintsDeals/1.0; +https://appleblueprints.com/) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36";

export const PLACEHOLDER_HOST_PATTERN =
  /(^|\.)example\.(com|org|net)$|placeholder|localhost|127\.0\.0\.1|0\.0\.0\.0|fake-deal|loremipsum/i;

export const HISTORICAL_LOWEST_MIN_DAYS = 90;

const WATCH_MODEL_SLUGS = {
  watchse3: "apple-watch-se-3rd-generation",
  watchseries10: "apple-watch-series-10",
  watchseries11: "apple-watch-series-11",
  watchseries12: "apple-watch-series-12",
  watchultra2: "apple-watch-ultra-2",
  watchultra3: "apple-watch-ultra-3",
  watchultra4: "apple-watch-ultra-4",
};

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"));
}

export function catalogProductsFromSnapshot(snapshot) {
  return snapshot?.products?.items ?? [];
}

export function catalogSlugSet(products) {
  return new Set((products ?? []).map((item) => item?.fields?.slug).filter(Boolean));
}

export function normalizeText(value) {
  return String(value || "")
    .replace(/\u00a0/g, " ")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseMoney(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return Math.round(value * 100) / 100;
  }

  const text = String(value ?? "").replace(/[^0-9.]/g, "");
  if (!text) {
    return null;
  }

  const amount = Number.parseFloat(text);
  return Number.isFinite(amount) ? Math.round(amount * 100) / 100 : null;
}

export function computeSavings(currentPrice, referencePrice) {
  const current = parseMoney(currentPrice);
  const reference = parseMoney(referencePrice);
  if (current == null || reference == null || reference <= current || current <= 0) {
    return null;
  }

  const savingsAmount = Math.round((reference - current) * 100) / 100;
  const savingsPercent = Math.round((savingsAmount / reference) * 1000) / 10;
  if (savingsAmount <= 0 || savingsPercent <= 0) {
    return null;
  }

  return { currentPrice: current, referencePrice: reference, savingsAmount, savingsPercent };
}

export function extractRefurbGridBootstrap(html) {
  const source = String(html || "");
  const match = source.match(/window\.REFURB_GRID_BOOTSTRAP\s*=\s*(\{.*?\});\s*<\/script>/s);
  if (!match) {
    return null;
  }

  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

export function parseAppleRefurbishedTiles(html) {
  const bootstrap = extractRefurbGridBootstrap(html);
  return Array.isArray(bootstrap?.tiles) ? bootstrap.tiles : [];
}

export function parseAppleProductPage(html) {
  const source = String(html || "");
  const currentMatch = source.match(/"currentPrice"\s*:\s*\{[^}]*"raw_amount"\s*:\s*"([0-9.]+)"/);
  const originalMatch = source.match(/"originalProductAmount"\s*:\s*([0-9.]+)/);
  const titleMatch = source.match(/<title>([^<]+)<\/title>/i);
  const unavailable = /currently unavailable|out of stock|no longer available/i.test(source);
  const addToBag = /add to bag/i.test(source);

  return {
    title: titleMatch ? normalizeText(titleMatch[1].replace(/\s+-\s+Apple\s*$/i, "")) : "",
    currentPrice: currentMatch ? parseMoney(currentMatch[1]) : null,
    referencePrice: originalMatch ? parseMoney(originalMatch[1]) : null,
    inStock: addToBag && !unavailable,
  };
}

function titleHas(title, pattern) {
  return pattern.test(normalizeText(title).toLowerCase());
}

export function matchAppleRefurbishedSlug(tile) {
  const title = normalizeText(tile?.title);
  const lower = title.toLowerCase();
  const dims = tile?.filters?.dimensions ?? {};
  const model = String(dims.refurbClearModel || "").toLowerCase();
  const year = String(dims.dimensionRelYear || "");
  const size = String(dims.dimensionScreensize || "").toLowerCase();

  if (WATCH_MODEL_SLUGS[model]) {
    return WATCH_MODEL_SLUGS[model];
  }

  if (model === "macbookair" || lower.includes("macbook air")) {
    const chip = lower.includes("m5") ? "m5" : lower.includes("m4") ? "m4" : lower.includes("m3") ? "m3" : "";
    const inches = size.includes("15") || lower.includes("15-inch") ? "15" : "13";
    if (chip) {
      return `macbook-air-${inches}-inch-${chip}`;
    }
  }

  if (model === "macbookpro" || lower.includes("macbook pro")) {
    const inches = size.includes("16") || lower.includes("16-inch") ? "16" : "14";
    if (lower.includes("m5 max") || lower.includes("m5 pro")) {
      return `macbook-pro-${inches}-inch-m5-pro-m5-max`;
    }
    if (/\bm5\b/.test(lower) && !lower.includes("m5 pro") && !lower.includes("m5 max")) {
      return `macbook-pro-${inches}-inch-m5`;
    }
    if (lower.includes("m4 max")) {
      return `macbook-pro-${inches}-inch-m4-max`;
    }
    if (lower.includes("m4 pro")) {
      return `macbook-pro-${inches}-inch-m4-pro`;
    }
    if (/\bm4\b/.test(lower)) {
      return `macbook-pro-${inches}-inch-m4`;
    }
  }

  if (model === "imac" || lower.includes("imac")) {
    if (lower.includes("m6")) {
      return "imac-24-inch-m6";
    }
    if (lower.includes("m4")) {
      return "imac-m4";
    }
    if (lower.includes("m3")) {
      return "imac-24-inch-m3";
    }
  }

  if (model === "display" || lower.includes("studio display")) {
    if (lower.includes("xdr")) {
      return "studio-display-xdr";
    }
    if (year === "2026" || titleHas(title, /studio display -/)) {
      return "studio-display-2026";
    }
    return "studio-display";
  }

  if (lower.includes("ipad mini") && (lower.includes("a17") || year === "2024")) {
    return "ipad-mini-a17-pro";
  }
  if (lower.includes("ipad mini") && (lower.includes("a20") || year === "2026")) {
    return "ipad-mini-a20-pro";
  }
  if (model === "ipadmini6" || lower.includes("ipad mini 6")) {
    return "ipad-mini";
  }

  if (lower.includes("ipad air") && lower.includes("13") && lower.includes("m4")) {
    return "ipad-air-13-inch-m4";
  }
  if (lower.includes("ipad air") && lower.includes("11") && lower.includes("m4")) {
    return "ipad-air-11-inch-m4";
  }
  if (lower.includes("ipad air") && lower.includes("13") && lower.includes("m3")) {
    return "ipad-air-13-inch-m3";
  }
  if (lower.includes("ipad air") && lower.includes("11") && lower.includes("m3")) {
    return "ipad-air-11-inch-m3";
  }
  if (lower.includes("ipad air") && lower.includes("m2")) {
    return lower.includes("13") ? "ipad-air-13-inch-m2" : "ipad-air-11-inch-m2";
  }

  if ((lower.includes("ipad pro") && lower.includes("13") && lower.includes("m5")) || model === "ipadpro_13" && year === "2025") {
    if (lower.includes("m5") || year === "2025") {
      return "ipad-pro-13-inch-m5";
    }
  }
  if (lower.includes("ipad pro") && lower.includes("13") && (lower.includes("m4") || year === "2024")) {
    return "ipad-pro-13-inch-m4";
  }
  if (lower.includes("ipad pro") && lower.includes("11") && lower.includes("m5")) {
    return "ipad-pro-11-inch-m5";
  }
  if (lower.includes("ipad pro") && lower.includes("11") && (lower.includes("m4") || (model === "ipadpro_11" && year === "2024"))) {
    return "ipad-pro-11-inch-m4";
  }
  if (lower.includes("12.9-inch ipad pro") && (lower.includes("6th") || year === "2022")) {
    return "ipad-pro-12-9-inch-m2";
  }
  if (lower.includes("11-inch ipad pro") && (lower.includes("4th") || (model === "ipadpro_11" && year === "2022"))) {
    return "ipad-pro-11-inch-m2";
  }

  if (lower.includes("iphone 16 plus")) return "iphone-16-plus";
  if (lower.includes("iphone 16 pro max")) return "iphone-16-pro-max";
  if (lower.includes("iphone 16 pro")) return "iphone-16-pro";
  if (lower.includes("iphone 16e")) return "iphone-16e";
  if (/\biphone 16\b/.test(lower)) return "iphone-16";
  if (lower.includes("iphone 15 pro max")) return "iphone-15-pro-max";
  if (lower.includes("iphone 15 pro")) return "iphone-15-pro";
  if (lower.includes("iphone 15 plus")) return "iphone-15-plus";
  if (/\biphone 15\b/.test(lower)) return "iphone-15";

  if (lower.includes("homepod mini")) return "homepod-mini";
  if (lower.includes("homepod")) return "homepod-2nd-generation";
  if (lower.includes("apple tv 4k") && lower.includes("3rd")) return "apple-tv-4k-3rd-generation";
  if (lower.includes("apple tv 4k")) return "apple-tv-4k-3rd-generation";

  return null;
}

export function extractAppleConfiguration(tile) {
  const title = normalizeText(tile?.title).replace(/^Refurbished\s+/i, "");
  const dims = tile?.filters?.dimensions ?? {};
  const chipMatch = title.match(/\b(M\d(?:\s(?:Pro|Max|Ultra))?|A\d{2}(?:\sPro)?)\b/i);
  const storage = dims.dimensionCapacity ? String(dims.dimensionCapacity).toUpperCase() : extractStorage(title);
  const memory = dims.tsMemorySize ? String(dims.tsMemorySize).toUpperCase() : extractMemory(title);
  const color = formatColor(dims.dimensionColor) || extractColor(title);
  const connectivity = formatConnectivity(dims.dimensionconnectivity || dims.dimensionConnection, title);

  return {
    chip: chipMatch ? chipMatch[1].replace(/\s+/g, " ") : null,
    memory,
    storage,
    color,
    connectivity,
    sku: tile?.partNumber || null,
    modelNumber: tile?.omnitureModel?.basePartNumber || tile?.partNumber || null,
    upc: null,
    summary: title,
  };
}

function extractStorage(title) {
  const match = String(title).match(/\b(\d+(?:GB|TB))\b/i);
  return match ? match[1].toUpperCase() : null;
}

function extractMemory(title) {
  const match = String(title).match(/\b(\d+GB)\s+(?:unified\s+)?memory\b/i);
  return match ? match[1].toUpperCase() : null;
}

function formatColor(value) {
  if (!value) {
    return null;
  }

  return String(value)
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function extractColor(title) {
  const match = String(title).match(/\s-\s([^-(]+?)(?:\s*\(|$)/);
  return match ? normalizeText(match[1]) : null;
}

function formatConnectivity(value, title) {
  const raw = String(value || "").toLowerCase();
  const text = String(title || "").toLowerCase();
  if (raw.includes("cell") || text.includes("cellular") || text.includes("wi-fi + cellular") || text.includes("wi‑fi+cellular")) {
    return "Wi-Fi + Cellular";
  }
  if (raw.includes("wifi") || text.includes("wi-fi") || text.includes("wifi")) {
    return "Wi-Fi";
  }
  if (raw.includes("gps") || text.includes("gps")) {
    return text.includes("cellular") ? "GPS + Cellular" : "GPS";
  }
  if (text.includes("unlocked")) {
    return "Unlocked";
  }
  return null;
}

export function appleDealFromTile(tile, { productSlug, verifiedAt, productPage } = {}) {
  const currentPrice = parseMoney(tile?.price?.currentPrice?.raw_amount ?? productPage?.currentPrice);
  const referencePrice = parseMoney(tile?.price?.originalProductAmount ?? productPage?.referencePrice);
  const savings = computeSavings(currentPrice, referencePrice);
  if (!productSlug || !savings || !tile?.partNumber || !tile?.productDetailsUrl) {
    return null;
  }

  const sku = String(tile.partNumber);
  const path = String(tile.productDetailsUrl).split("?")[0];
  const directUrl = path.startsWith("http") ? path : `https://www.apple.com${path}`;
  const configuration = extractAppleConfiguration(tile);
  const inStock = productPage ? Boolean(productPage.inStock) : true;
  // Apple's own photo of this exact listing. Only a plain image name is kept, so it cannot point elsewhere.
  const imageName = String(tile.image?.imageName || "");

  return {
    ...(/^[\w.-]+$/.test(imageName) ? { imageName } : {}),
    dealId: `apple-refurbished-us:${sku}:refurbished:US`,
    productSlug,
    retailerId: "apple-refurbished-us",
    region: "US",
    currency: "USD",
    condition: "refurbished",
    configuration,
    currentPrice: savings.currentPrice,
    referencePrice: savings.referencePrice,
    referencePriceSource: "apple-refurbished-original",
    savingsAmount: savings.savingsAmount,
    savingsPercent: savings.savingsPercent,
    directUrl,
    inStock,
    featured: false,
    verifiedAt,
    expiresAt: null,
    status: inStock ? "active" : "out-of-stock",
    priceHistoryKey: `apple-refurbished-us:${sku}:refurbished:US`,
    historicalLowest: false,
  };
}

export function matchBestBuyProductSlug(product, catalogProducts) {
  const name = normalizeText(product?.name).toLowerCase();
  if (!name.includes("apple") && !/\b(iphone|ipad|macbook|imac|watch|airpods|homepod)\b/.test(name)) {
    return null;
  }

  const candidates = (catalogProducts ?? [])
    .map((item) => ({
      slug: item?.fields?.slug,
      name: normalizeText(item?.fields?.productName).toLowerCase(),
    }))
    .filter((item) => item.slug && item.name);

  const exact = candidates.find((item) => name.includes(item.name));
  if (exact) {
    return exact.slug;
  }

  const simplified = name
    .replace(/apple\s+/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

  const scored = candidates
    .map((item) => {
      const tokens = item.name.replace(/[^a-z0-9]+/g, " ").split(" ").filter((token) => token.length > 1);
      const hits = tokens.filter((token) => simplified.includes(token)).length;
      return { slug: item.slug, hits, tokens: tokens.length };
    })
    .filter((item) => item.tokens > 0 && item.hits === item.tokens)
    .sort((left, right) => right.tokens - left.tokens);

  return scored[0]?.slug ?? null;
}

export function parseBestBuyProductsResponse(payload) {
  return Array.isArray(payload?.products) ? payload.products : [];
}

export function parseBestBuyBuyingOptions(payload) {
  if (Array.isArray(payload?.results)) {
    return payload.results;
  }
  if (Array.isArray(payload?.buyingOptions)) {
    return payload.buyingOptions;
  }
  return [];
}

export function bestBuyDealFromProduct(product, { productSlug, verifiedAt, condition, buyingOption } = {}) {
  const currentPrice = parseMoney(buyingOption?.price ?? product?.salePrice);
  const referencePrice = parseMoney(buyingOption?.regularPrice ?? product?.regularPrice);
  const savings = computeSavings(currentPrice, referencePrice);
  const sku = String(buyingOption?.sku || product?.sku || "");
  const directUrl = String(buyingOption?.url || product?.url || "");
  if (!productSlug || !savings || !sku || !directUrl) {
    return null;
  }

  const resolvedCondition = condition || mapBestBuyCondition(product?.condition);
  const inStock = buyingOption ? buyingOption.available !== false : product?.onlineAvailability !== false;

  return {
    dealId: `best-buy-us:${sku}:${resolvedCondition}:US`,
    productSlug,
    retailerId: "best-buy-us",
    region: "US",
    currency: "USD",
    condition: resolvedCondition,
    configuration: {
      chip: null,
      memory: null,
      storage: null,
      color: product?.color || null,
      connectivity: null,
      sku,
      modelNumber: product?.modelNumber || null,
      upc: product?.upc || null,
      summary: normalizeText(product?.name),
    },
    currentPrice: savings.currentPrice,
    referencePrice: savings.referencePrice,
    referencePriceSource: "best-buy-regular-price",
    savingsAmount: savings.savingsAmount,
    savingsPercent: savings.savingsPercent,
    directUrl,
    inStock,
    featured: false,
    verifiedAt,
    expiresAt: null,
    status: inStock ? "active" : "out-of-stock",
    priceHistoryKey: `best-buy-us:${sku}:${resolvedCondition}:US`,
    historicalLowest: false,
  };
}

export function mapBestBuyCondition(condition) {
  const value = String(condition || "").toLowerCase();
  if (value.includes("refurb") || value.includes("pre-owned") || value.includes("preowned")) {
    return "refurbished";
  }
  if (value.includes("open")) {
    return "open-box";
  }
  return "new";
}

export function dedupeDeals(deals) {
  const byId = new Map();
  for (const deal of deals ?? []) {
    if (!deal?.dealId) {
      continue;
    }
    const existing = byId.get(deal.dealId);
    if (!existing || String(deal.verifiedAt) > String(existing.verifiedAt)) {
      byId.set(deal.dealId, deal);
    }
  }
  return [...byId.values()];
}

export function markFeaturedDeals(deals, limit = 12) {
  const active = (deals ?? []).filter((deal) => deal.status === "active" && deal.inStock);
  const bestBySlug = new Map();
  for (const deal of active) {
    const current = bestBySlug.get(deal.productSlug);
    if (!current || deal.savingsPercent > current.savingsPercent) {
      bestBySlug.set(deal.productSlug, deal);
    }
  }

  const featuredIds = new Set(
    [...bestBySlug.values()]
      .sort((left, right) => right.savingsPercent - left.savingsPercent || right.savingsAmount - left.savingsAmount)
      .slice(0, limit)
      .map((deal) => deal.dealId),
  );

  return (deals ?? []).map((deal) => ({ ...deal, featured: featuredIds.has(deal.dealId) }));
}

export function archiveMissingDeals(previousDeals, nextDeals, verifiedAt) {
  const nextIds = new Set((nextDeals ?? []).map((deal) => deal.dealId));
  const archived = (previousDeals ?? [])
    .filter((deal) => deal?.dealId && !nextIds.has(deal.dealId) && deal.status === "active")
    .map((deal) => ({
      ...deal,
      status: deal.inStock === false ? "out-of-stock" : "archived",
      featured: false,
      verifiedAt: deal.verifiedAt || verifiedAt,
    }));

  return [...(nextDeals ?? []), ...archived];
}

export function recordPriceHistory(history, deals, verifiedAt) {
  const series = { ...(history?.series ?? {}) };
  const day = String(verifiedAt).slice(0, 10);

  for (const deal of deals ?? []) {
    if (!deal?.priceHistoryKey || deal.status !== "active") {
      continue;
    }

    const points = [...(series[deal.priceHistoryKey] ?? [])];
    const last = points[points.length - 1];
    const point = {
      date: day,
      currentPrice: deal.currentPrice,
      referencePrice: deal.referencePrice,
      currency: deal.currency,
      verifiedAt,
      sourceUrl: deal.directUrl,
    };

    if (!last || last.date !== day) {
      points.push(point);
    } else if (last.currentPrice !== deal.currentPrice || last.referencePrice !== deal.referencePrice) {
      points.push(point);
    }

    series[deal.priceHistoryKey] = points;
  }

  return { schemaVersion: 1, series };
}

export function countHistoryDays(history, priceHistoryKey) {
  const points = history?.series?.[priceHistoryKey] ?? [];
  return new Set(points.map((point) => point.date).filter(Boolean)).size;
}

export function applyHistoricalLowestFlags(deals, history) {
  return (deals ?? []).map((deal) => {
    const days = countHistoryDays(history, deal.priceHistoryKey);
    if (days < HISTORICAL_LOWEST_MIN_DAYS) {
      return { ...deal, historicalLowest: false };
    }

    const prices = (history.series[deal.priceHistoryKey] ?? []).map((point) => point.currentPrice);
    const lowest = Math.min(...prices);
    return { ...deal, historicalLowest: deal.currentPrice <= lowest };
  });
}

export function isPlaceholderUrl(url) {
  try {
    const parsed = new URL(url);
    return PLACEHOLDER_HOST_PATTERN.test(parsed.hostname) || PLACEHOLDER_HOST_PATTERN.test(url);
  } catch {
    return true;
  }
}

export function validateDealsData({
  dealsFile,
  retailersFile,
  affiliatesFile,
  priceHistoryFile,
  catalogProducts,
} = {}) {
  const errors = [];
  const slugs = catalogSlugSet(catalogProducts);
  const retailers = new Map((retailersFile?.retailers ?? []).map((item) => [item.retailerId, item]));
  const deals = dealsFile?.deals ?? [];

  if (!Array.isArray(retailersFile?.retailers) || retailersFile.retailers.length === 0) {
    errors.push("retailers.json must list verified retailers.");
  }

  for (const program of affiliatesFile?.programs ?? []) {
    if (!["not-applied", "pending", "approved"].includes(program.status)) {
      errors.push(`Affiliate program ${program.programId} has an invalid status.`);
    }
    if (program.status !== "approved" && (program.linkTemplate || program.partnerTag)) {
      errors.push(`Affiliate program ${program.programId} must keep linkTemplate and partnerTag empty until approved.`);
    }
  }

  const seen = new Set();
  for (const deal of deals) {
    if (!deal?.dealId) {
      errors.push("A deal is missing dealId.");
      continue;
    }
    if (seen.has(deal.dealId)) {
      errors.push(`Duplicate dealId ${deal.dealId}.`);
    }
    seen.add(deal.dealId);

    if (deal.status !== "active") {
      continue;
    }

    if (!slugs.has(deal.productSlug)) {
      errors.push(`Active deal ${deal.dealId} has unknown productSlug ${deal.productSlug}.`);
    }
    if (!deal.verifiedAt) {
      errors.push(`Active deal ${deal.dealId} is missing verifiedAt.`);
    }
    if (!deal.directUrl) {
      errors.push(`Active deal ${deal.dealId} is missing directUrl.`);
    } else if (isPlaceholderUrl(deal.directUrl)) {
      errors.push(`Active deal ${deal.dealId} uses a placeholder or example domain.`);
    }
    if (!retailers.has(deal.retailerId)) {
      errors.push(`Active deal ${deal.dealId} has unknown retailerId ${deal.retailerId}.`);
    }

    const savings = computeSavings(deal.currentPrice, deal.referencePrice);
    if (!savings || deal.savingsAmount <= 0 || deal.savingsPercent <= 0) {
      errors.push(`Active deal ${deal.dealId} has invalid or non-positive savings.`);
    } else if (
      Math.abs(savings.savingsAmount - deal.savingsAmount) > 0.05 ||
      Math.abs(savings.savingsPercent - deal.savingsPercent) > 0.15
    ) {
      errors.push(`Active deal ${deal.dealId} savings do not match current and reference prices.`);
    }

    if (deal.historicalLowest) {
      const days = countHistoryDays(priceHistoryFile, deal.priceHistoryKey);
      if (days < HISTORICAL_LOWEST_MIN_DAYS) {
        errors.push(`Active deal ${deal.dealId} is labeled historical lowest without 90 days of history.`);
      }
    }

    if (!["US", "CA"].includes(deal.region) || !["USD", "CAD"].includes(deal.currency)) {
      errors.push(`Active deal ${deal.dealId} has an unsupported region or currency.`);
    }
    if (deal.region === "US" && deal.currency !== "USD") {
      errors.push(`Active deal ${deal.dealId} must use USD in the US.`);
    }
    if (deal.region === "CA" && deal.currency !== "CAD") {
      errors.push(`Active deal ${deal.dealId} must use CAD in Canada.`);
    }
  }

  return { ok: errors.length === 0, errors };
}

export async function fetchText(url, fetchImpl = fetch) {
  const response = await fetchImpl(url, {
    redirect: "follow",
    headers: {
      "User-Agent": USER_AGENT,
      "Accept-Language": "en-US,en;q=0.9",
      Accept: "text/html,application/xhtml+xml,application/json",
    },
  });
  const text = await response.text();
  return { ok: response.ok, status: response.status, url: response.url || url, text };
}

export async function mapPool(items, concurrency, mapper) {
  const results = new Array(items.length);
  let index = 0;

  async function worker() {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await mapper(items[current], current);
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}
