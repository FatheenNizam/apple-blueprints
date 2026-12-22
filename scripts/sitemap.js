import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

export const SITE_ORIGIN = "https://appleblueprints.com";
export const STATIC_SITEMAP_PATHS = ["/", "/buyers-guide", "/explore", "/compare"];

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

export function getContentfulConfig(env = {}) {
  const space = env.VITE_CONTENTFUL_SPACE_ID || env.CONTENTFUL_SPACE_ID;
  const accessToken = env.VITE_CONTENTFUL_ACCESS_TOKEN || env.CONTENTFUL_ACCESS_TOKEN;
  const environment = env.VITE_CONTENTFUL_ENVIRONMENT_ID || env.CONTENTFUL_ENVIRONMENT_ID || "master";

  if (!space || !accessToken) {
    return null;
  }

  return { space, accessToken, environment };
}

export async function fetchProductSitemapPaths(env = {}, fetchImpl = fetch) {
  const config = getContentfulConfig(env);
  if (!config) {
    return [];
  }

  const url = new URL(`https://cdn.contentful.com/spaces/${config.space}/environments/${config.environment}/entries`);
  url.searchParams.set("content_type", "product");
  url.searchParams.set("limit", "1000");
  url.searchParams.set("select", "fields.slug");

  const response = await fetchImpl(url, {
    headers: {
      Authorization: `Bearer ${config.accessToken}`,
    },
  });

  if (!response.ok) {
    throw new Error(`Contentful sitemap request failed with ${response.status}`);
  }

  const data = await response.json();
  return (data.items ?? [])
    .map((item) => item?.fields?.slug)
    .filter(Boolean)
    .map((slug) => `/product/${slug}`);
}

export async function collectSitemapPaths(env = {}, fetchImpl = fetch) {
  const paths = [...STATIC_SITEMAP_PATHS];

  try {
    const productPaths = await fetchProductSitemapPaths(env, fetchImpl);
    paths.push(...productPaths);
  } catch (error) {
    console.warn(`Sitemap product URLs skipped: ${error.message}`);
  }

  return paths;
}

export async function writeSitemap({ outFile, env = {}, fetchImpl = fetch } = {}) {
  const paths = await collectSitemapPaths(env, fetchImpl);
  const xml = buildSitemapXml(paths);
  await mkdir(dirname(outFile), { recursive: true });
  await writeFile(outFile, xml, "utf8");
  return { outFile, paths, xml };
}
