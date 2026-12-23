#!/usr/bin/env node
// Builds the short-lived Amazon deals feed. Amazon data is never written into the repository.
//   node scripts/amazon/update-deals.mjs --dry-run                 (live API, writes nothing)
//   node scripts/amazon/update-deals.mjs --fixture file.json       (no network, writes nothing)
//   node scripts/amazon/update-deals.mjs --out dir                 (used by the workflow)
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "./creators-api.mjs";
import { titleMatches, verifyDeal } from "./rules.mjs";

const ROOT = resolve(fileURLToPath(import.meta.url), "../../..");
const DISCOVERY_EVERY_MS = 6 * 60 * 60 * 1000 - 10 * 60 * 1000;
const KEEP_PREVIOUS_MS = 20 * 60 * 60 * 1000;
export const FEED_FILE = "amazon-deals.json";

const readJson = async (path) => JSON.parse(await readFile(path, "utf8"));

export function onSaleProducts(catalog) {
  return new Map(
    catalog.products.items
      .map((item) => item.fields)
      .filter((fields) => fields.status === "released" && fields.availability === "current")
      .map((fields) => [fields.slug, fields]),
  );
}

export async function buildFeed({ client, products, curated = [], previous, now = new Date() }) {
  const hidden = new Set(curated.filter((entry) => entry.hidden).map((entry) => entry.asin));
  const candidates = new Map();
  for (const entry of previous?.candidates ?? []) candidates.set(entry.asin, entry);

  const discover = !previous?.lastDiscoveryAt || now - Date.parse(previous.lastDiscoveryAt) >= DISCOVERY_EVERY_MS;
  if (discover) {
    for (const product of products.values()) {
      for (const item of await client.search(product.productName)) {
        if (titleMatches(item.itemInfo?.title?.displayValue, product.productName)) {
          candidates.set(item.asin, { asin: item.asin, productSlug: product.slug });
        }
      }
    }
  }
  // Hand-checked entries win over discovered ones. One entry per ASIN.
  for (const entry of curated) candidates.set(entry.asin, { ...entry, trusted: true });
  for (const asin of hidden) candidates.delete(asin);

  const list = [...candidates.values()].filter((entry) => products.has(entry.productSlug));
  const items = new Map((await client.getItems(list.map((entry) => entry.asin))).map((item) => [item.asin, item]));

  const deals = [];
  const rejected = {};
  for (const entry of list) {
    const item = items.get(entry.asin);
    const result = item ? verifyDeal(item, entry, products.get(entry.productSlug), now) : { rejected: "unavailable" };
    if (result.deal) deals.push(result.deal);
    else rejected[result.rejected] = (rejected[result.rejected] ?? 0) + 1;
  }

  // Colors of one configuration share a list price: show only the cheapest.
  const best = new Map();
  for (const deal of deals) {
    const key = `${deal.productSlug}:${deal.referencePrice}`;
    if (!best.has(key) || deal.currentPrice < best.get(key).currentPrice) best.set(key, deal);
  }

  return {
    feed: {
      generatedAt: now.toISOString(),
      lastDiscoveryAt: discover ? now.toISOString() : previous.lastDiscoveryAt,
      candidates: list.map(({ asin, productSlug }) => ({ asin, productSlug })),
      deals: [...best.values()],
    },
    stats: { discovered: discover, candidates: list.length, deals: best.size, rejected },
  };
}

/** After a failed run, keep recent data; never keep Amazon data near the 24-hour limit. */
export function fallbackFeed(previous, now = new Date()) {
  if (previous && now - Date.parse(previous.generatedAt) < KEEP_PREVIOUS_MS) return previous;
  return {
    generatedAt: now.toISOString(),
    lastDiscoveryAt: null,
    candidates: previous?.candidates ?? [],
    deals: [],
  };
}

/** Optional overrides edited in Contentful (content type "amazonListing": ASINs only, never prices). */
export async function contentfulEntries(env, fetchImpl = fetch) {
  const { CONTENTFUL_SPACE_ID: space, CONTENTFUL_ACCESS_TOKEN: token } = env;
  if (!space || !token) return [];
  const url = `https://cdn.contentful.com/spaces/${space}/environments/master/entries?content_type=amazonListing&limit=200`;
  const response = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 400) return []; // the content type has not been created yet
  if (!response.ok) throw new Error(`Contentful returned HTTP ${response.status}.`);
  return (await response.json()).items
    .map(({ fields }) => ({
      asin: String(fields.asin ?? "").trim().toUpperCase(),
      productSlug: fields.productSlug,
      appleListPrice: fields.appleListPrice,
      hidden: Boolean(fields.hidden),
    }))
    .filter((entry) => /^[A-Z0-9]{10}$/.test(entry.asin));
}

function fixtureClient(fixture) {
  return {
    search: async (name) => fixture.search[name] ?? [],
    getItems: async (asins) => fixture.items.filter((item) => asins.includes(item.asin)),
  };
}

async function main() {
  const args = process.argv.slice(2);
  const option = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
  const fixturePath = option("--fixture");
  const out = option("--out");
  const env = process.env;

  const config = await readJson(resolve(ROOT, "src/data/amazon.json"));
  const affiliates = await readJson(resolve(ROOT, "src/data/affiliates.json"));
  const partnerTag = affiliates.programs.find((program) => program.retailerId === "amazon-us").partnerTag;
  const products = onSaleProducts(await readJson(resolve(ROOT, "src/generated/catalog-data.json")));

  let client;
  if (fixturePath) {
    client = fixtureClient(await readJson(resolve(fixturePath)));
  } else if (env.AMAZON_CREATORS_CLIENT_ID && env.AMAZON_CREATORS_CLIENT_SECRET) {
    client = createClient({
      clientId: env.AMAZON_CREATORS_CLIENT_ID,
      clientSecret: env.AMAZON_CREATORS_CLIENT_SECRET,
      version: env.AMAZON_CREATORS_VERSION || "3.1",
      partnerTag,
    });
  } else {
    console.log("Amazon API credentials are not set yet. Nothing to do.");
    return;
  }

  let previous = null;
  if (!fixturePath && config.feedUrl) {
    try {
      const response = await fetch(`${config.feedUrl}?t=${Date.now()}`);
      if (response.ok) previous = await response.json();
    } catch {
      console.log("No previous feed could be read; starting fresh.");
    }
  }

  let feed;
  try {
    const curated = [...config.products, ...(await contentfulEntries(env))];
    const result = await buildFeed({ client, products, curated, previous });
    feed = result.feed;
    // Counts only: this repository's logs are public, so no prices are printed.
    console.log(JSON.stringify(result.stats, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
    if (!out) return;
    feed = fallbackFeed(previous);
  }

  if (!out) {
    console.log("Dry run: nothing was written or published.");
    return;
  }
  await mkdir(out, { recursive: true });
  await writeFile(resolve(out, FEED_FILE), JSON.stringify(feed), "utf8");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
