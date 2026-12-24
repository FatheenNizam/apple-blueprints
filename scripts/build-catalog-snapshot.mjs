import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeVisibleCatalogPrices } from "../src/productPricing.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const GENERATED_SNAPSHOT_PATH = resolve(ROOT, "src/generated/catalog-data.json");
export const PUBLIC_SNAPSHOT_PATH = resolve(ROOT, "public/catalog-data.json");
export const PRODUCT_PAGE_LIMIT = 1000;
export const MAX_PRODUCT_CDA_CALLS = 2;

const BLOCKED_STATUSES = new Set([401, 402, 403, 429]);

export function getContentfulConfig(env = {}) {
  const space = env.VITE_CONTENTFUL_SPACE_ID || env.CONTENTFUL_SPACE_ID;
  const accessToken = env.VITE_CONTENTFUL_ACCESS_TOKEN || env.CONTENTFUL_ACCESS_TOKEN;
  const environment = env.VITE_CONTENTFUL_ENVIRONMENT_ID || env.CONTENTFUL_ENVIRONMENT_ID || "master";
  const entryId = env.VITE_CONTENTFUL_ENTRY_ID || env.CONTENTFUL_ENTRY_ID;

  if (!space || !accessToken || !entryId) {
    return null;
  }

  return { space, accessToken, environment, entryId };
}

export function isLink(value) {
  return Boolean(value?.sys?.type === "Link" && value?.sys?.id && value?.sys?.linkType);
}

export function resolveLinks(value, indexes, seen = new Set()) {
  if (Array.isArray(value)) {
    return value.map((item) => resolveLinks(item, indexes, seen)).filter((item) => item != null);
  }

  if (!value || typeof value !== "object") {
    return value;
  }

  if (isLink(value)) {
    const collection = value.sys.linkType === "Asset" ? indexes.assets : indexes.entries;
    const linked = collection.get(value.sys.id);
    if (!linked) {
      return value;
    }
    return resolveEntry(linked, indexes, seen);
  }

  if (value.sys?.type === "Entry" || value.sys?.type === "Asset") {
    return resolveEntry(value, indexes, seen);
  }

  const resolved = {};
  for (const [key, nested] of Object.entries(value)) {
    resolved[key] = resolveLinks(nested, indexes, seen);
  }
  return resolved;
}

function resolveEntry(entry, indexes, seen) {
  const id = entry?.sys?.id;
  const cacheKey = `${entry?.sys?.type || "Unknown"}:${id || ""}`;
  if (id && seen.has(cacheKey)) {
    return entry;
  }
  if (id) {
    seen.add(cacheKey);
  }

  const resolved = {
    ...entry,
    fields: entry.fields ? resolveLinks(entry.fields, indexes, seen) : entry.fields,
  };

  if (id) {
    seen.delete(cacheKey);
  }

  return resolved;
}

export function buildLinkIndexes(includes = {}) {
  return {
    entries: new Map((includes.Entry ?? []).map((entry) => [entry.sys.id, entry])),
    assets: new Map((includes.Asset ?? []).map((asset) => [asset.sys.id, asset])),
  };
}

export function normalizeProductsPayload(pages) {
  const items = [];
  const entries = [];
  const assets = [];
  let total = 0;
  let skip = 0;
  let limit = PRODUCT_PAGE_LIMIT;

  for (const page of pages) {
    total = page.total ?? total;
    skip = page.skip ?? skip;
    limit = page.limit ?? limit;
    items.push(...(page.items ?? []));
    entries.push(...(page.includes?.Entry ?? []));
    assets.push(...(page.includes?.Asset ?? []));
  }

  const indexes = buildLinkIndexes({ Entry: entries, Asset: assets });
  return {
    sys: { type: "Array" },
    total: total || items.length,
    skip: 0,
    limit,
    items: items.map((item) => resolveEntry(item, indexes, new Set())),
  };
}

export function normalizeSiteContentPayload(payload, entryId) {
  const indexes = buildLinkIndexes(payload.includes ?? {});
  const item = (payload.items ?? []).find((entry) => entry?.sys?.id === entryId) ?? payload.items?.[0] ?? null;
  return item ? resolveEntry(item, indexes, new Set()) : null;
}

export function isQuotaOrAuthFailure(status, bodyText = "") {
  if (BLOCKED_STATUSES.has(status)) {
    return true;
  }

  const text = String(bodyText).toLowerCase();
  return text.includes("quota") || text.includes("rate limit") || text.includes("payment required");
}

async function readJsonResponse(response) {
  const text = await response.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  return { text, data };
}

async function contentfulGet(url, accessToken, fetchImpl) {
  const response = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const { text, data } = await readJsonResponse(response);

  if (!response.ok) {
    const error = new Error(`Contentful request failed with ${response.status}`);
    error.status = response.status;
    error.body = text;
    error.quotaBlocked = isQuotaOrAuthFailure(response.status, text);
    throw error;
  }

  return data ?? {};
}

export async function fetchProductsFromContentful(config, fetchImpl = fetch) {
  const pages = [];
  let skip = 0;
  let total = Infinity;
  let calls = 0;

  while (skip < total && calls < MAX_PRODUCT_CDA_CALLS) {
    const url = new URL(`https://cdn.contentful.com/spaces/${config.space}/environments/${config.environment}/entries`);
    url.searchParams.set("content_type", "product");
    url.searchParams.set("include", "2");
    url.searchParams.set("limit", String(PRODUCT_PAGE_LIMIT));
    url.searchParams.set("skip", String(skip));

    const page = await contentfulGet(url, config.accessToken, fetchImpl);
    calls += 1;
    pages.push(page);

    const items = page.items ?? [];
    total = Number.isFinite(page.total) ? page.total : items.length;
    skip += items.length;

    if (items.length === 0) {
      break;
    }
  }

  return { products: normalizeProductsPayload(pages), calls };
}

export async function fetchSiteContentFromContentful(config, fetchImpl = fetch) {
  const url = new URL(`https://cdn.contentful.com/spaces/${config.space}/environments/${config.environment}/entries`);
  url.searchParams.set("sys.id", config.entryId);
  url.searchParams.set("include", "2");

  const payload = await contentfulGet(url, config.accessToken, fetchImpl);
  return normalizeSiteContentPayload(payload, config.entryId);
}

export function createSnapshot({ products, siteContent, generatedAt = new Date().toISOString() }) {
  sanitizeVisibleCatalogPrices(products);
  return {
    generatedAt,
    counts: {
      products: products?.items?.length ?? 0,
      siteContentItems: siteContent ? 1 : 0,
    },
    products,
    siteContent,
  };
}

export async function readSnapshotFile(path) {
  try {
    const raw = await readFile(path, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function isUsableSnapshot(snapshot) {
  return Boolean(snapshot?.products?.items?.length);
}

async function writeSnapshotFiles(snapshot, generatedPath, publicPath) {
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  await mkdir(dirname(generatedPath), { recursive: true });
  await mkdir(dirname(publicPath), { recursive: true });
  await writeFile(generatedPath, json, "utf8");
  await writeFile(publicPath, json, "utf8");
}

// If the live site holds a newer catalog than the repository, keep that one, so a build made
// while Contentful is unavailable never takes the site back to older content.
async function restoreNewerLiveSnapshot({ generatedPath, publicPath, liveUrl, fetchImpl }) {
  if (!liveUrl) return;
  try {
    const response = await fetchImpl(liveUrl);
    if (!response.ok) return;
    const live = JSON.parse(await response.text());
    const current = await readSnapshotFile(generatedPath);
    if (isUsableSnapshot(live) && !(Date.parse(current?.generatedAt) >= Date.parse(live.generatedAt))) {
      await writeSnapshotFiles(live, generatedPath, publicPath);
      console.warn(`Catalog snapshot fallback: using the live site's copy from ${live.generatedAt}.`);
    }
  } catch (error) {
    console.warn(`Catalog snapshot fallback: the live copy could not be read (${error.message}).`);
  }
}

async function preserveExistingSnapshot({ generatedPath, publicPath, reason, liveUrl, fetchImpl }) {
  await restoreNewerLiveSnapshot({ generatedPath, publicPath, liveUrl, fetchImpl });
  const generated = await readSnapshotFile(generatedPath);
  const published = await readSnapshotFile(publicPath);
  const snapshot = isUsableSnapshot(generated)
    ? generated
    : isUsableSnapshot(published)
      ? published
      : generated || published;

  if (!snapshot) {
    console.warn(
      `Catalog snapshot fallback: ${reason}. No existing snapshot was found; writing an empty catalog so the build can continue.`,
    );
    const empty = createSnapshot({
      products: { sys: { type: "Array" }, total: 0, skip: 0, limit: PRODUCT_PAGE_LIMIT, items: [] },
      siteContent: null,
    });
    await writeSnapshotFiles(empty, generatedPath, publicPath);
    return { snapshot: empty, fallback: true, wroteEmpty: true };
  }

  console.warn(`Catalog snapshot fallback: ${reason}. Keeping the existing committed snapshot.`);
  await mkdir(dirname(generatedPath), { recursive: true });
  await mkdir(dirname(publicPath), { recursive: true });
  const sourcePath = isUsableSnapshot(generated) || generated ? generatedPath : publicPath;
  if (sourcePath === publicPath) {
    await copyFile(publicPath, generatedPath);
  }
  await copyFile(generatedPath, publicPath);
  return { snapshot, fallback: true, wroteEmpty: false };
}

export async function buildCatalogSnapshot({
  env = process.env,
  fetchImpl = fetch,
  generatedPath = GENERATED_SNAPSHOT_PATH,
  publicPath = PUBLIC_SNAPSHOT_PATH,
  now = () => new Date(),
  liveUrl = null,
} = {}) {
  const fallback = { generatedPath, publicPath, liveUrl, fetchImpl };
  const config = getContentfulConfig(env);
  if (!config) {
    return preserveExistingSnapshot({
      ...fallback,
      reason: "Contentful environment variables are missing",
    });
  }

  try {
    const { products, calls } = await fetchProductsFromContentful(config, fetchImpl);
    if (!products.items.length) {
      return preserveExistingSnapshot({
        ...fallback,
        reason: "Contentful returned 0 products",
      });
    }

    const siteContent = await fetchSiteContentFromContentful(config, fetchImpl);
    const snapshot = createSnapshot({
      products,
      siteContent,
      generatedAt: now().toISOString(),
    });
    await writeSnapshotFiles(snapshot, generatedPath, publicPath);
    console.log(
      `Catalog snapshot wrote ${snapshot.counts.products} products using ${calls + 1} Contentful CDA call${calls + 1 === 1 ? "" : "s"}.`,
    );
    return { snapshot, fallback: false, calls: calls + 1 };
  } catch (error) {
    const status = error?.status ? `HTTP ${error.status}` : error?.message || "network error";
    const reason = error?.quotaBlocked
      ? `Contentful API quota or access was blocked (${status})`
      : `Contentful API request failed (${status})`;
    return preserveExistingSnapshot({ ...fallback, reason });
  }
}

async function loadDotEnv(env = process.env) {
  try {
    const text = await readFile(resolve(ROOT, ".env"), "utf8");
    for (const line of text.split("\n")) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) {
        continue;
      }
      const separator = trimmed.indexOf("=");
      const key = trimmed.slice(0, separator);
      const value = trimmed.slice(separator + 1);
      if (!env[key]) {
        env[key] = value;
      }
    }
  } catch {
    // Local .env is optional when Netlify injects Contentful credentials.
  }
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  await loadDotEnv(process.env);
  const result = await buildCatalogSnapshot({
    env: process.env,
    liveUrl: "https://appleblueprints.com/catalog-data.json",
  });
  if (result.fallback) {
    console.warn("Continuing build with the fallback catalog snapshot.");
  }
}
