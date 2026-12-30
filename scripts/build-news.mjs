// Turns the published articles in content/entries/article into the files the site reads.
// Drafts (no publishedVersion) are left out. No network calls.
// Prices, rumored dates and refurbished deals on the product cards are read from the site's data at build time.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getAmazonLink } from "../src/amazonLink.js";
import { getDealSaving } from "../src/dealPrice.js";
import { articleKind } from "../src/newsSections.js";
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

// The cheapest deal now on offer for each product, and the biggest saving on it as a percentage.
export function bestDeals(deals) {
  const best = new Map();
  for (const deal of deals.filter((item) => item.status === "active" && item.inStock && item.region === "US")) {
    if (!getDealSaving(deal)) continue;
    const found = best.get(deal.productSlug);
    const cheapest = !found || deal.currentPrice < found.cheapest.currentPrice ? deal : found.cheapest;
    best.set(deal.productSlug, {
      cheapest,
      savingsPercent: Math.max(found?.savingsPercent ?? 0, deal.savingsPercent),
    });
  }
  return best;
}

// The fields src/dealPrice.js needs to word the cheapest deal's own price, crossed-out price and saving.
function cardDeal({ cheapest, savingsPercent }) {
  const { currentPrice, referencePrice, referencePriceSource, currency, region, verifiedAt } = cheapest;
  const price = { currentPrice, referencePrice, referencePriceSource, currency, region, verifiedAt };
  return { ...price, percent: Math.round(savingsPercent) };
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
  // The write-up in an article, so it can be read without opening the product.
  const description = product.fields.description?.trim();
  const features = product.fields.features ?? [];
  let upcoming = "";
  if (next?.status === "announced") upcoming = "New one announced";
  else if (next?.status === "rumored") upcoming = `New one rumored ${next.friendlyDateLabel}`.trim();
  return {
    ...(deal && { deal: cardDeal(deal) }),
    ...(amazon && { amazon }),
    ...(description && { description }),
    ...(features.length && { features }),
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
  // A story may have one picture of its own, shown where the product pictures go.
  const ownPicture = ({ picture, pictureAlt }) => {
    const file = content.assets[picture]?.file;
    return file ? { picture: `/media/${file}`, pictureAlt: pictureAlt ?? "" } : {};
  };
  return published("article")
    .map(({ fields }) => ({
      slug: fields.slug,
      title: fields.title,
      date: fields.date,
      kind: articleKind(fields.body),
      summary: fields.summary,
      body: fields.body,
      products: (fields.products ?? []).filter((slug) => products.has(slug)).map(mentioned),
      ...ownPicture(fields),
      socialPost: fields.socialPost,
      ...(fields.pictureVersion && { pictureVersion: fields.pictureVersion }),
      // "distribute": false keeps a story on the site only: no News feed entry and no automatic social picture.
      ...(fields.distribute === false && { distribute: false }),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.slug.localeCompare(b.slug));
}

export async function buildNews({ contentDir = CONTENT_DIR, outDir = OUT_DIR, dealsPath = DEALS_PATH } = {}) {
  const articles = newsFromContent(loadContent(contentDir), await readDeals(dealsPath));
  // The short list is part of the main app (page titles); the full text loads only with the news pages.
  const index = articles.map(({ slug, title, date, summary, products, picture, pictureVersion }) => ({
    slug,
    title,
    date,
    summary,
    hasPicture: Boolean(picture) || products.some((product) => product.image),
    ...(pictureVersion && { pictureVersion }),
  }));
  await mkdir(outDir, { recursive: true });
  const write = (name, data) => writeFile(resolve(outDir, name), `export default ${JSON.stringify(data, null, 2)};\n`, "utf8");
  await write("news-index.js", index);
  await write("news-articles.js", articles.map(({ socialPost, ...article }) => article));
  console.log(`News wrote ${articles.length} articles.`);
  return articles;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await buildNews();
