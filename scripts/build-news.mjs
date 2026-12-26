// Turns the published articles in content/entries/article into the files the site reads.
// Drafts (no publishedVersion) are left out. No network calls.
// Prices and rumored dates on the product cards are read from the catalog at build time.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { articleKind } from "../src/newsSections.js";
import { PRODUCT_LINE_GROUPS, getEffectiveProductLine } from "../src/productLineHierarchy.js";
import { getProductPriceDisplay } from "../src/productPricing.js";
import { getProductReleaseCycle } from "../src/releaseCycle.js";
import { catalogFromContent } from "./build-catalog-snapshot.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "src", "generated");

const FAMILIES = { iphone: "iPhone", mac: "Mac", ipad: "iPad", watch: "Watch" };

// What a product card says: its price, and what is known about the next model.
function productCard(product, catalog) {
  const { slug, productName: name, images } = product.fields;
  const line = getEffectiveProductLine(product);
  const group = PRODUCT_LINE_GROUPS.find(({ subLines }) => subLines.includes(line));
  const cycle = getProductReleaseCycle(product, catalog);
  const next = cycle?.upcomingSuccessor;
  let upcoming = "";
  if (next?.status === "announced") upcoming = "New one announced";
  else if (next?.status === "rumored") upcoming = `New one rumored ${next.friendlyDateLabel}`.trim();
  return {
    slug,
    name,
    image: images?.[0]?.fields?.file?.url,
    price: getProductPriceDisplay(product).compactLabel,
    family: FAMILIES[group?.id] ?? "More",
    upcoming,
    replaced: Boolean(cycle?.isSuperseded),
  };
}

export function newsFromContent(content) {
  const published = (type) => content.entries.filter((e) => e.type === type && e.publishedVersion && !e.archivedVersion);
  const catalog = catalogFromContent(content).products.items;
  const products = new Map(catalog.map((product) => [product.fields.slug, product]));
  const mentioned = (slug) => productCard(products.get(slug), catalog);
  return published("article")
    .map(({ fields }) => ({
      slug: fields.slug,
      title: fields.title,
      date: fields.date,
      kind: articleKind(fields.body),
      summary: fields.summary,
      body: fields.body,
      products: (fields.products ?? []).filter((slug) => products.has(slug)).map(mentioned),
      socialPost: fields.socialPost,
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export async function buildNews({ contentDir = CONTENT_DIR, outDir = OUT_DIR } = {}) {
  const articles = newsFromContent(loadContent(contentDir));
  // The short list is part of the main app (page titles); the full text loads only with the news pages.
  const index = articles.map(({ slug, title, date, summary, products }) => ({
    slug,
    title,
    date,
    summary,
    hasPicture: products.some((product) => product.image),
  }));
  await mkdir(outDir, { recursive: true });
  const write = (name, data) => writeFile(resolve(outDir, name), `export default ${JSON.stringify(data, null, 2)};\n`, "utf8");
  await write("news-index.js", index);
  await write("news-articles.js", articles.map(({ socialPost, ...article }) => article));
  console.log(`News wrote ${articles.length} articles.`);
  return articles;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildNews();
