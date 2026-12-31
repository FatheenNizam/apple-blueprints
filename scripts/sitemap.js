import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { getArticleSummary, getNewsPaths } from "../src/newsData.js";
import { DEFAULT_SNAPSHOT_PATH, getSnapshotProducts, readCatalogSnapshot } from "./read-catalog-snapshot.js";

export const SITE_ORIGIN = "https://appleblueprints.com";
export const STATIC_SITEMAP_PATHS = ["/", "/timeline", "/buyers-guide", "/explore", "/compare", "/deals", "/privacy", "/how-we-decide", ...getNewsPaths()];

export function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function buildSitemapXml(paths) {
  const uniquePaths = [...new Set(paths.filter(Boolean))];
  const urls = uniquePaths
    .map((path) => {
      const loc = path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
      return `  <url>\n    <loc>${escapeXml(loc)}</loc>\n  </url>`;
    })
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

// Google reads news from the last two days. With nothing that new, the latest story stays listed
// so the file is never empty.
export function buildNewsSitemapXml(articles) {
  const newest = articles.map((article) => article.date).sort().at(-1);
  const from = newest ? new Date(Date.parse(newest) - 86400000).toISOString().slice(0, 10) : "";
  const urls = articles
    .filter((article) => article.date >= from)
    .map(
      (article) =>
        `  <url>\n    <loc>${escapeXml(`${SITE_ORIGIN}/news/${article.slug}`)}</loc>\n    <news:news>\n      <news:publication>\n        <news:name>Apple Blueprints</news:name>\n        <news:language>en</news:language>\n      </news:publication>\n      <news:publication_date>${article.date}</news:publication_date>\n      <news:title>${escapeXml(article.title)}</news:title>\n    </news:news>\n  </url>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">\n${urls}\n</urlset>\n`;
}

export async function writeNewsSitemap({ outFile, articles = getNewsPaths().map(getArticleSummary).filter(Boolean) }) {
  const xml = buildNewsSitemapXml(articles);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, xml, "utf8");
  return { outFile, xml };
}

export async function fetchProductSitemapPaths({ snapshot, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
  const catalog = snapshot ?? (await readCatalogSnapshot(snapshotPath));
  return getSnapshotProducts(catalog)
    .map((item) => item?.fields?.slug)
    .filter(Boolean)
    .map((slug) => `/product/${slug}`);
}

export async function collectSitemapPaths({ snapshot, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
  const paths = [...STATIC_SITEMAP_PATHS];

  try {
    const productPaths = await fetchProductSitemapPaths({ snapshot, snapshotPath });
    paths.push(...productPaths);
  } catch (error) {
    console.warn(`Sitemap product URLs skipped: ${error.message}`);
  }

  return paths;
}

export async function writeSitemap({ outFile, snapshot, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
  const paths = await collectSitemapPaths({ snapshot, snapshotPath });
  const xml = buildSitemapXml(paths);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, xml, "utf8");
  return { outFile, paths, xml };
}
