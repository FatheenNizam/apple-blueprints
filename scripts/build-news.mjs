// Turns the published articles in content/entries/article into the files the site reads.
// Drafts (no publishedVersion) are left out. No network calls.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { articleKind } from "../src/newsSections.js";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";

const OUT_DIR = resolve(dirname(fileURLToPath(import.meta.url)), "..", "src", "generated");

export function newsFromContent({ entries, assets = {} }) {
  const published = (type) => entries.filter((e) => e.type === type && e.publishedVersion && !e.archivedVersion);
  const products = new Map(published("product").map((e) => [e.fields.slug, e.fields]));
  const mentioned = (slug) => {
    const { productName: name, images } = products.get(slug);
    const file = assets[images?.[0]]?.file;
    return { slug, name, ...(file ? { image: `/media/${file}` } : {}) };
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
