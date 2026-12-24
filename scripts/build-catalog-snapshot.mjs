// Builds the catalog the site reads from the files in content/. No network calls.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { sanitizeVisibleCatalogPrices } from "../src/productPricing.js";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const GENERATED_SNAPSHOT_PATH = resolve(ROOT, "src/generated/catalog-data.json");
export const PUBLIC_SNAPSHOT_PATH = resolve(ROOT, "public/catalog-data.json");
export const SITE_CONTENT_TYPE = "siteContent";

// Published entries only, with links replaced by what they point to.
export function catalogFromContent({ model, assets, entries }) {
  const published = new Map(entries.filter((e) => e.publishedVersion && !e.archivedVersion).map((e) => [e.id, e]));
  const asset = (id) => {
    const a = assets[id];
    if (!a) return null;
    const details = { size: a.size, image: { width: a.width, height: a.height } };
    return {
      sys: { id, type: "Asset" },
      fields: { title: a.title, description: a.description, file: { url: `/media/${a.file}`, fileName: a.file, contentType: a.contentType, details } },
    };
  };
  const resolveEntry = (e) => {
    const defs = Object.fromEntries(model.contentTypes[e.type].fields.map((f) => [f.id, f]));
    const fields = {};
    for (const [id, value] of Object.entries(e.fields)) {
      const def = defs[id];
      if (!def || def.omitted) continue;
      const kind = def.type === "Link" ? def.linkType : def.items?.type === "Link" ? def.items.linkType : null;
      const follow = (target) => (kind === "Asset" ? asset(target) : published.has(target) ? resolveEntry(published.get(target)) : null);
      fields[id] = !kind ? value : Array.isArray(value) ? value.map(follow).filter(Boolean) : follow(value);
    }
    const sys = {
      id: e.id,
      type: "Entry",
      createdAt: e.createdAt,
      updatedAt: e.updatedAt,
      contentType: { sys: { type: "Link", linkType: "ContentType", id: e.type } },
    };
    return { sys, fields };
  };
  const newestFirst = [...published.values()].sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const items = newestFirst.filter((e) => e.type === "product").map(resolveEntry);
  const site = newestFirst.find((e) => e.type === SITE_CONTENT_TYPE);
  return {
    products: { sys: { type: "Array" }, total: items.length, skip: 0, limit: 1000, items },
    siteContent: site ? resolveEntry(site) : null,
  };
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

export async function buildCatalogSnapshot({
  contentDir = CONTENT_DIR,
  generatedPath = GENERATED_SNAPSHOT_PATH,
  publicPath = PUBLIC_SNAPSHOT_PATH,
  now = () => new Date(),
} = {}) {
  const snapshot = createSnapshot({ ...catalogFromContent(loadContent(contentDir)), generatedAt: now().toISOString() });
  // Stop the build rather than publish an empty site; the last good version stays live.
  if (!snapshot.products.items.length || !snapshot.siteContent) throw new Error("content/ has no published products or site content");
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  for (const path of [generatedPath, publicPath]) {
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, json, "utf8");
  }
  console.log(`Catalog snapshot wrote ${snapshot.counts.products} products.`);
  return { snapshot };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await buildCatalogSnapshot();
