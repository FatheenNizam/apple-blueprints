// Turns the published articles in content/entries/article into the files the site reads.
// Drafts (no publishedVersion) are left out. No network calls.
// Prices, rumored dates and refurbished deals on the product cards are read from the site's data at build time.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getAmazonLink } from "../src/amazonLink.js";
import { articleKind, parseBody } from "../src/newsSections.js";
import { PRODUCT_LINE_GROUPS, getEffectiveProductLine } from "../src/productLineHierarchy.js";
import { getProductPriceDisplay } from "../src/productPricing.js";
import { getProductReleaseCycle } from "../src/releaseCycle.js";
import { catalogFromContent } from "./build-catalog-snapshot.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { DEALS_PATH } from "./deals-lib.mjs";

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "src", "generated");

const siteData = async (name) => JSON.parse(await readFile(new URL(`../src/data/${name}.json`, import.meta.url), "utf8"));
const affiliates = await siteData("affiliates");
const amazonData = await siteData("amazon");

const FAMILIES = { iphone: "iPhone", mac: "Mac", ipad: "iPad", watch: "Watch" };

export const readDeals = async (path = DEALS_PATH) => JSON.parse(await readFile(path, "utf8")).deals ?? [];

// The lowest price and biggest saving now on offer for each product.
export function bestDeals(deals) {
  const best = new Map();
  for (const deal of deals.filter((item) => item.status === "active" && item.inStock && item.savingsPercent > 0)) {
    const found = best.get(deal.productSlug) ?? { price: deal.currentPrice, savingsPercent: deal.savingsPercent };
    best.set(deal.productSlug, {
      price: Math.min(found.price, deal.currentPrice),
      savingsPercent: Math.max(found.savingsPercent, deal.savingsPercent),
    });
  }
  return best;
}

// What a product card says: its price, what is known about the next model, and any refurbished deal.
function productCard(product, catalog, deal) {
  const { slug, productName: name, images } = product.fields;
  const line = getEffectiveProductLine(product);
  const group = PRODUCT_LINE_GROUPS.find(({ subLines }) => subLines.includes(line));
  const cycle = getProductReleaseCycle(product, catalog);
  // The same link the product page uses; none for products that are not on sale.
  const amazon = getAmazonLink(product, affiliates, amazonData.products)?.href;
  const next = cycle?.upcomingSuccessor;
  let upcoming = "";
  if (next?.status === "announced") upcoming = "New one announced";
  else if (next?.status === "rumored") upcoming = `New one rumored ${next.friendlyDateLabel}`.trim();
  return {
    ...(deal && { deal: { price: deal.price, percent: Math.round(deal.savingsPercent) } }),
    ...(amazon && { amazon }),
    rumored: product.fields.status === "rumored",
    slug,
    name,
    image: images?.[0]?.fields?.file?.url,
    price: product.fields.status === "rumored" ? "" : getProductPriceDisplay(product).compactLabel,
    family: FAMILIES[group?.id] ?? "More",
    upcoming,
    replaced: Boolean(cycle?.isSuperseded),
  };
}

export function newsFromContent(content, deals = []) {
  const published = (type) => content.entries.filter((e) => e.type === type && e.publishedVersion && !e.archivedVersion);
  const catalog = catalogFromContent(content).products.items;
  const products = new Map(catalog.map((product) => [product.fields.slug, product]));
  const offers = bestDeals(deals);
  const mentioned = (slug) => productCard(products.get(slug), catalog, offers.get(slug));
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

// A new issue of these replaces the last one.
const SERIES = /^\d{4}-\d{2}-\d{2}-(buy-now-or-wait|refurbished-deals|coming-soon|apple-by-budget)/;

// The one story each product page points to: buy or wait advice when it names the product, otherwise the
// newest story that does. Expects the newest article first.
export function relatedStories(articles) {
  const seen = new Set();
  const current = articles.filter(({ slug }) => {
    const series = slug.match(SERIES)?.[1];
    if (!series) return true;
    if (seen.has(series)) return false;
    seen.add(series);
    return true;
  });
  const roundupDate = current.find(({ slug }) => slug.includes("-buy-now-or-wait-"))?.date ?? "";
  const advises = ({ date, body }) => date >= roundupDate && parseBody(body).sections.some(({ tone }) => tone === "wait" || tone === "caution");
  const ordered = [...current.filter(advises), ...current.filter((article) => !advises(article))];
  const stories = {};
  for (const { slug, title, date, products } of ordered) {
    for (const product of products) stories[product.slug] ??= { slug, title, date };
  }
  return stories;
}

export async function buildNews({ contentDir = CONTENT_DIR, outDir = OUT_DIR, dealsPath = DEALS_PATH } = {}) {
  const articles = newsFromContent(loadContent(contentDir), await readDeals(dealsPath));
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
  await write("news-related.js", relatedStories(articles));
  console.log(`News wrote ${articles.length} articles.`);
  return articles;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildNews();
