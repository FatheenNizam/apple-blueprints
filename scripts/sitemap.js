import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { getNewsPaths } from "../src/newsData.js";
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
