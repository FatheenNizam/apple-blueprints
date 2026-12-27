// Works out the "Last updated" dates from what visitors can actually see.
// Each build compares the content with what the live site published last time (/freshness.json):
// a date moves only when the visible content changed, so deploys, design work and price checks
// that find nothing new leave it alone.
import crypto from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getProductReleaseCycle } from "../src/releaseCycle.js";
import { catalogFromContent } from "./build-catalog-snapshot.mjs";
import { loadContent } from "./content-store.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const PUBLIC_PATH = resolve(ROOT, "public/freshness.json");
export const GENERATED_PATH = resolve(ROOT, "src/generated/freshness.json");
const LIVE_URL = "https://appleblueprints.com/freshness.json";

// Raise this when the fingerprint below changes, so that a code change alone moves no dates.
export const VERSION = 1;

// The visible value of anything: linked entries become their fields, pictures their address.
function visible(value) {
  if (Array.isArray(value)) return value.map(visible);
  if (!value || typeof value !== "object") return value;
  if (value.sys?.type === "Asset") return value.fields?.file?.url ?? null;
  if (value.sys && value.fields) return visible(value.fields);
  return Object.fromEntries(
    Object.keys(value)
      .sort()
      .map((key) => [key, visible(value[key])]),
  );
}

const hashOf = (value) => crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 16);
const newest = (dates) => dates.filter(Boolean).sort().at(-1) ?? null;

// What a visitor sees of a deal. The time it was last checked is deliberately left out.
const dealView = (deal) => [
  deal.dealId,
  deal.retailerId,
  deal.condition,
  deal.configuration?.summary,
  deal.currentPrice,
  deal.referencePrice,
  deal.savingsPercent,
  deal.directUrl,
  Boolean(deal.featured),
  Boolean(deal.historicalLowest),
  deal.expiresAt,
];

function upcomingModel(product, catalog) {
  const next = getProductReleaseCycle(product, catalog)?.upcomingSuccessor;
  return next ? [next.status, next.friendlyDateLabel, (next.products ?? []).map((item) => item.name ?? item.slug)] : null;
}

// Fingerprints the site: one per product page, one for everything together.
export function fingerprint({ content, deals = [], specs = {}, amazon = {}, retailers = {} }) {
  const catalog = catalogFromContent(content).products.items;
  const shown = deals
    .filter((deal) => deal.status === "active" && deal.inStock)
    .sort((a, b) => String(a.dealId).localeCompare(String(b.dealId)));
  const amazonPages = (amazon.products ?? []).filter((entry) => !entry.hidden);

  const products = {};
  for (const product of catalog) {
    const { slug } = product.fields;
    if (!slug) continue;
    products[slug] = {
      hash: hashOf([
        visible(product.fields),
        upcomingModel(product, catalog),
        shown.filter((deal) => deal.productSlug === slug).map(dealView),
        amazonPages.filter((entry) => entry.productSlug === slug).map((entry) => entry.asin),
        visible(specs[slug] ?? null),
      ]),
      changed: product.sys.updatedAt,
    };
  }

  const others = content.entries
    .filter((entry) => entry.type !== "product" && entry.publishedVersion && !entry.archivedVersion)
    .sort((a, b) => a.id.localeCompare(b.id));
  const site = {
    hash: hashOf([
      Object.keys(products)
        .sort()
        .map((slug) => [slug, products[slug].hash]),
      others.map((entry) => [entry.type, entry.id, visible(entry.fields)]),
      shown.map((deal) => [deal.productSlug, ...dealView(deal)]),
      amazonPages.map((entry) => [entry.productSlug, entry.asin]),
      visible(retailers),
    ]),
    changed: newest([...others.map((entry) => entry.updatedAt), ...catalog.map((product) => product.sys.updatedAt)]),
  };
  return { site, products };
}

// Gives every fingerprint its date. "previous" is what was published last time.
// keepDates: true when "previous" may be out of date, so no new date can honestly be claimed.
export function dateFingerprints(current, previous, now, { keepDates = false } = {}) {
  const dated = (item, before) => {
    // With nothing to compare with, start from the content's own saved time, never one in the future.
    if (!before) return { hash: item.hash, date: previous && !keepDates ? now : [item.changed, now].sort()[0] };
    const same = keepDates || previous.version !== VERSION || before.hash === item.hash;
    return { hash: item.hash, date: same ? before.date : now };
  };
  return {
    version: VERSION,
    site: dated(current.site, previous?.site),
    products: Object.fromEntries(
      Object.entries(current.products).map(([slug, item]) => [slug, dated(item, previous?.products?.[slug])]),
    ),
  };
}

const readJson = async (path, fallback) => {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch {
    return fallback;
  }
};

// The copy saved in the repo is the starting point; on Netlify the live site's copy replaces it.
export async function loadPrevious({ fromLive, fetchImpl = fetch, savedPath = PUBLIC_PATH, attempts = 3 } = {}) {
  const saved = await readJson(savedPath, null);
  if (!fromLive) return { previous: saved, keepDates: false };
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetchImpl(`${LIVE_URL}?t=${Date.now()}`, { signal: AbortSignal.timeout(10_000) });
      // Not published yet: the very first build with this feature.
      if (response.status === 404) return { previous: saved, keepDates: false };
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const live = await response.json();
      if (!live?.site?.hash || !live.products) throw new Error("unexpected file");
      return { previous: live, keepDates: false };
    } catch (error) {
      console.warn(`Freshness: could not read the live dates (attempt ${attempt}): ${error.message}`);
    }
  }
  return { previous: saved, keepDates: true };
}

export async function buildFreshness({ now = new Date().toISOString(), fromLive = process.env.NETLIFY === "true" } = {}) {
  const data = (name) => readJson(resolve(ROOT, `src/data/${name}.json`), {});
  const [deals, specs, amazon, retailers] = await Promise.all(["deals", "specs", "amazon", "retailers"].map(data));
  const current = fingerprint({ content: loadContent(), deals: deals.deals, specs, amazon, retailers });
  const { previous, keepDates } = await loadPrevious({ fromLive });
  const result = dateFingerprints(current, previous, now, { keepDates });
  const json = `${JSON.stringify(result)}\n`;
  for (const path of [PUBLIC_PATH, GENERATED_PATH]) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, json, "utf8");
  }
  return result;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { site, products } = await buildFreshness();
  console.log(`Freshness: site ${site.date}, ${Object.keys(products).length} product pages.`);
}
