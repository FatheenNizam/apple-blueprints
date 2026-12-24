#!/usr/bin/env node
import { writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  APPLE_REFURBISHED_CATEGORIES,
  CATALOG_SNAPSHOT_PATH,
  DEALS_PATH,
  PRICE_HISTORY_PATH,
  appleDealFromTile,
  applyHistoricalLowestFlags,
  archiveMissingDeals,
  bestBuyDealFromProduct,
  catalogProductsFromSnapshot,
  catalogSlugSet,
  dedupeDeals,
  fetchText,
  mapBestBuyCondition,
  mapPool,
  markFeaturedDeals,
  matchAppleRefurbishedSlug,
  matchBestBuyProductSlug,
  parseAppleProductPage,
  parseAppleRefurbishedTiles,
  parseBestBuyBuyingOptions,
  parseBestBuyProductsResponse,
  readJson,
  recordPriceHistory,
} from "./deals-lib.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Data protection: a sync that loses this much of the previous list is treated as broken.
const MIN_KEPT_RATIO = 0.6;
const GUARD_FROM = 20;

// Retries network errors, rate limits and server errors so a brief outage heals itself.
export async function fetchWithRetry(url, fetchImpl, { attempts = 3, delayMs = 2000 } = {}) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      const page = await fetchText(url, fetchImpl);
      if (page.ok || (page.status < 500 && page.status !== 429) || attempt >= attempts) {
        return page;
      }
    } catch (error) {
      if (attempt >= attempts) {
        throw error;
      }
    }
    await new Promise((done) => setTimeout(done, delayMs * attempt));
  }
}

async function verifyAppleProductPage(deal, fetchImpl, retry) {
  try {
    const page = await fetchWithRetry(deal.directUrl, fetchImpl, retry);
    if (!page.ok) {
      return null;
    }
    const parsed = parseAppleProductPage(page.text);
    if (parsed.currentPrice != null && Math.abs(parsed.currentPrice - deal.currentPrice) > 1) {
      return null;
    }
    if (parsed.referencePrice != null && parsed.referencePrice <= deal.currentPrice) {
      return null;
    }
    if (parsed.referencePrice != null && Math.abs(parsed.referencePrice - deal.referencePrice) > 1) {
      deal = {
        ...deal,
        referencePrice: parsed.referencePrice,
      };
    }
    return {
      ...deal,
      inStock: parsed.inStock || deal.inStock,
      status: parsed.inStock || deal.inStock ? "active" : "out-of-stock",
    };
  } catch {
    return null;
  }
}

export async function syncAppleRefurbishedDeals({
  catalogProducts,
  fetchImpl = fetch,
  now = new Date(),
  verifyProductPages = true,
  retry,
  failedCategories = [],
} = {}) {
  const slugs = catalogSlugSet(catalogProducts);
  const verifiedAt = now.toISOString();
  const tiles = [];

  for (const category of APPLE_REFURBISHED_CATEGORIES) {
    const page = await fetchWithRetry(category.url, fetchImpl, retry);
    if (!page.ok) {
      failedCategories.push(`${category.id} (HTTP ${page.status})`);
      console.warn(`Apple refurbished ${category.id} returned HTTP ${page.status}; skipping that category.`);
      continue;
    }
    tiles.push(...parseAppleRefurbishedTiles(page.text));
  }

  const candidates = [];
  for (const tile of tiles) {
    const productSlug = matchAppleRefurbishedSlug(tile);
    if (!productSlug || !slugs.has(productSlug)) {
      continue;
    }
    const deal = appleDealFromTile(tile, { productSlug, verifiedAt });
    if (deal) {
      candidates.push(deal);
    }
  }

  const verified = [];
  if (!verifyProductPages) {
    verified.push(...candidates);
  } else {
    const checked = await mapPool(candidates, 4, (deal) => verifyAppleProductPage(deal, fetchImpl, retry));
    for (const deal of checked) {
      if (deal?.status === "active") {
        verified.push(deal);
      }
    }
  }

  return verified;
}

async function fetchBestBuyJson(url, fetchImpl) {
  const page = await fetchText(url, fetchImpl);
  if (!page.ok) {
    throw new Error(`Best Buy API request failed with HTTP ${page.status}`);
  }
  return JSON.parse(page.text);
}

export async function syncBestBuyDeals({
  catalogProducts,
  apiKey = process.env.BESTBUY_API_KEY,
  fetchImpl = fetch,
  now = new Date(),
} = {}) {
  if (!apiKey) {
    console.log("BESTBUY_API_KEY is not set; skipping Best Buy deal sync.");
    return [];
  }

  const verifiedAt = now.toISOString();
  const deals = [];
  const conditions = ["new", "refurbished", "pre-owned"];

  for (const condition of conditions) {
    let page = 1;
    let totalPages = 1;
    while (page <= totalPages && page <= 5) {
      const url = new URL("https://api.bestbuy.com/v1/products(manufacturer=Apple)");
      url.searchParams.set("apiKey", apiKey);
      url.searchParams.set("format", "json");
      url.searchParams.set("pageSize", "100");
      url.searchParams.set("page", String(page));
      url.searchParams.set(
        "show",
        "sku,name,salePrice,regularPrice,url,upc,modelNumber,condition,onlineAvailability,color,manufacturer",
      );
      url.searchParams.set("condition", condition);

      const payload = await fetchBestBuyJson(url, fetchImpl);
      totalPages = Number(payload.totalPages) || 1;
      for (const product of parseBestBuyProductsResponse(payload)) {
        if (String(product.condition || condition).toLowerCase() !== condition && product.condition) {
          continue;
        }
        const productSlug = matchBestBuyProductSlug(product, catalogProducts);
        const deal = bestBuyDealFromProduct(product, {
          productSlug,
          verifiedAt,
          condition: mapBestBuyCondition(product.condition || condition),
        });
        if (deal) {
          deals.push(deal);
        }

        if (product.sku) {
          try {
            const optionsUrl = new URL(`https://api.bestbuy.com/v1/products/${product.sku}/buyingOptions`);
            optionsUrl.searchParams.set("apiKey", apiKey);
            optionsUrl.searchParams.set("format", "json");
            const optionsPayload = await fetchBestBuyJson(optionsUrl, fetchImpl);
            for (const option of parseBestBuyBuyingOptions(optionsPayload)) {
              const optionCondition = mapBestBuyCondition(option.condition || option.type || "open-box");
              if (optionCondition !== "open-box") {
                continue;
              }
              const openBoxDeal = bestBuyDealFromProduct(product, {
                productSlug,
                verifiedAt,
                condition: "open-box",
                buyingOption: option,
              });
              if (openBoxDeal) {
                deals.push(openBoxDeal);
              }
            }
          } catch {
            // Open-box options are optional; keep the main listing if buying options fail.
          }
        }
      }
      page += 1;
    }
  }

  return deals;
}

// Throwing here writes nothing, so the last known good deals stay live and the job shows as failed.
export function assertSafeToReplace(previousDeals, nextAppleDeals, failedCategories = [], env = {}) {
  if (env.DEALS_ALLOW_LARGE_DROP === "true") {
    return;
  }
  if (failedCategories.length) {
    throw new Error(`Kept the previous deals: could not read ${failedCategories.join(", ")}.`);
  }
  const before = (previousDeals ?? []).filter(
    (deal) => deal.status === "active" && String(deal.retailerId).startsWith("apple"),
  ).length;
  if (before >= GUARD_FROM && nextAppleDeals.length < before * MIN_KEPT_RATIO) {
    throw new Error(`Kept the previous deals: Apple deals fell from ${before} to ${nextAppleDeals.length}.`);
  }
}

export async function syncDeals({
  fetchImpl = fetch,
  now = new Date(),
  env = process.env,
  verifyProductPages = true,
  writeFiles = true,
  retry,
} = {}) {
  const snapshot = await readJson(CATALOG_SNAPSHOT_PATH);
  const catalogProducts = catalogProductsFromSnapshot(snapshot);
  const previousDealsFile = await readJson(DEALS_PATH).catch(() => ({ deals: [] }));
  const previousHistory = await readJson(PRICE_HISTORY_PATH).catch(() => ({ schemaVersion: 1, series: {} }));
  const verifiedAt = now.toISOString();

  const failedCategories = [];
  const appleDeals = await syncAppleRefurbishedDeals({
    catalogProducts,
    fetchImpl,
    now,
    verifyProductPages,
    retry,
    failedCategories,
  });
  assertSafeToReplace(previousDealsFile.deals, appleDeals, failedCategories, env);
  const bestBuyDeals = await syncBestBuyDeals({
    catalogProducts,
    apiKey: env.BESTBUY_API_KEY,
    fetchImpl,
    now,
  });

  const nextActive = markFeaturedDeals(dedupeDeals([...appleDeals, ...bestBuyDeals]));
  const merged = archiveMissingDeals(previousDealsFile.deals, nextActive, verifiedAt);
  const history = recordPriceHistory(previousHistory, nextActive, verifiedAt);
  const deals = applyHistoricalLowestFlags(merged, history);

  const dealsFile = {
    schemaVersion: 1,
    generatedAt: verifiedAt,
    defaultRegion: "US",
    defaultCurrency: "USD",
    supportedRegions: [
      { region: "US", currency: "USD", label: "US · USD", active: true },
      { region: "CA", currency: "CAD", label: "CA · CAD", active: false },
    ],
    deals,
  };

  if (writeFiles) {
    await writeFile(DEALS_PATH, `${JSON.stringify(dealsFile, null, 2)}\n`, "utf8");
    await writeFile(PRICE_HISTORY_PATH, `${JSON.stringify(history, null, 2)}\n`, "utf8");
  }

  const activeCount = deals.filter((deal) => deal.status === "active").length;
  console.log(`Deal sync wrote ${activeCount} active verified deals.`);
  return { dealsFile, history, activeCount };
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  await syncDeals();
}
