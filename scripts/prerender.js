import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { DEFAULT_SNAPSHOT_PATH, getSnapshotProducts, readCatalogSnapshot } from "./read-catalog-snapshot.js";
import {
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_IMAGE_ALT,
  INDEX_ROBOTS,
  DEFAULT_OG_IMAGE_HEIGHT,
  DEFAULT_OG_IMAGE_WIDTH,
  getRouteSeo,
} from "../src/seo.js";
import { getNewsPaths } from "../src/newsData.js";

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function replaceTag(html, pattern, replacement) {
  return pattern.test(html)
    ? html.replace(pattern, replacement)
    : html.replace("</head>", `    ${replacement}\n  </head>`);
}

function removeTag(html, pattern) {
  return html.replace(pattern, "");
}

export function injectProductSeo(html, seo) {
  let next = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(seo.title)}</title>`);
  next = replaceTag(
    next,
    /<meta name="description" content="[^"]*"\s*\/?>/,
    `<meta name="description" content="${escapeHtml(seo.description)}" />`,
  );
  next = replaceTag(
    next,
    /<meta name="robots" content="[^"]*"\s*\/?>/,
    `<meta name="robots" content="${escapeHtml(seo.robots || INDEX_ROBOTS)}" />`,
  );
  next = replaceTag(
    next,
    /<link rel="canonical" href="[^"]*"\s*\/?>/,
    `<link rel="canonical" href="${escapeHtml(seo.canonicalUrl)}" />`,
  );
  next = replaceTag(
    next,
    /<meta property="og:title" content="[^"]*"\s*\/?>/,
    `<meta property="og:title" content="${escapeHtml(seo.title)}" />`,
  );
  next = replaceTag(
    next,
    /<meta property="og:description" content="[^"]*"\s*\/?>/,
    `<meta property="og:description" content="${escapeHtml(seo.description)}" />`,
  );
  next = replaceTag(
    next,
    /<meta property="og:type" content="[^"]*"\s*\/?>/,
    `<meta property="og:type" content="${escapeHtml(seo.ogType || "product")}" />`,
  );
  next = replaceTag(
    next,
    /<meta property="og:url" content="[^"]*"\s*\/?>/,
    `<meta property="og:url" content="${escapeHtml(seo.canonicalUrl)}" />`,
  );

  if (seo.imageUrl) {
    next = replaceTag(
      next,
      /<meta property="og:image" content="[^"]*"\s*\/?>/,
      `<meta property="og:image" content="${escapeHtml(seo.imageUrl)}" />`,
    );
    next = replaceTag(
      next,
      /<meta name="twitter:image" content="[^"]*"\s*\/?>/,
      `<meta name="twitter:image" content="${escapeHtml(seo.imageUrl)}" />`,
    );

    if (seo.imageUrl === DEFAULT_OG_IMAGE) {
      next = replaceTag(
        next,
        /<meta property="og:image:width" content="[^"]*"\s*\/?>/,
        `<meta property="og:image:width" content="${DEFAULT_OG_IMAGE_WIDTH}" />`,
      );
      next = replaceTag(
        next,
        /<meta property="og:image:height" content="[^"]*"\s*\/?>/,
        `<meta property="og:image:height" content="${DEFAULT_OG_IMAGE_HEIGHT}" />`,
      );
      next = replaceTag(
        next,
        /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
        `<meta property="og:image:alt" content="${escapeHtml(DEFAULT_OG_IMAGE_ALT)}" />`,
      );
    } else {
      next = removeTag(next, /\s*<meta property="og:image:width" content="[^"]*"\s*\/?>/);
      next = removeTag(next, /\s*<meta property="og:image:height" content="[^"]*"\s*\/?>/);
      next = replaceTag(
        next,
        /<meta property="og:image:alt" content="[^"]*"\s*\/?>/,
        `<meta property="og:image:alt" content="${escapeHtml(seo.title)}" />`,
      );
    }
  }

  next = replaceTag(
    next,
    /<meta name="twitter:card" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:card" content="${seo.imageUrl ? "summary_large_image" : "summary"}" />`,
  );
  next = replaceTag(
    next,
    /<meta name="twitter:title" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:title" content="${escapeHtml(seo.title)}" />`,
  );
  next = replaceTag(
    next,
    /<meta name="twitter:description" content="[^"]*"\s*\/?>/,
    `<meta name="twitter:description" content="${escapeHtml(seo.description)}" />`,
  );

  const jsonLdScripts = (seo.jsonLd ?? [])
    .map(
      (entry) => `    <script type="application/ld+json">${JSON.stringify(entry).replaceAll("<", "\\u003c")}</script>`,
    )
    .join("\n");

  if (jsonLdScripts) {
    next = next.replace("</head>", `${jsonLdScripts}\n  </head>`);
  }

  const fallback = `      <noscript>
        <h1>${escapeHtml(seo.title)}</h1>
        <p>${escapeHtml(seo.description)}</p>
      </noscript>`;
  if (next.includes('<div id="wrapper"></div>')) {
    next = next.replace('<div id="wrapper"></div>', `<div id="wrapper"></div>\n${fallback}`);
  }

  return next;
}

function resolveLinkedAsset(link, assetsById) {
  const id = link?.sys?.id;
  return id ? (assetsById.get(id) ?? null) : null;
}

export function hydrateContentfulProduct(item, assetsById) {
  const images = (item?.fields?.images ?? [])
    .map((link) => (link?.fields ? link : resolveLinkedAsset(link, assetsById)))
    .filter(Boolean);
  return {
    ...item,
    fields: {
      ...item.fields,
      images,
    },
  };
}

export async function fetchProductsForPrerender({ snapshot, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
  const catalog = snapshot ?? (await readCatalogSnapshot(snapshotPath));
  const items = getSnapshotProducts(catalog);
  const assetsById = new Map(
    items
      .flatMap((item) => item?.fields?.images ?? [])
      .filter((asset) => asset?.sys?.id)
      .map((asset) => [asset.sys.id, asset]),
  );
  return items.filter((item) => item?.fields?.slug).map((item) => hydrateContentfulProduct(item, assetsById));
}

export async function writeProductHtmlPages({ outDir, snapshot, snapshotPath = DEFAULT_SNAPSHOT_PATH } = {}) {
  const indexPath = join(outDir, "index.html");
  const template = await readFile(indexPath, "utf8");
  let products = [];

  try {
    products = await fetchProductsForPrerender({ snapshot, snapshotPath });
  } catch (error) {
    console.warn(`Product HTML prerender skipped: ${error.message}`);
    return { outDir, pages: [] };
  }

  const pages = [];
  for (const product of products) {
    const slug = product.fields.slug;
    const seo = getRouteSeo({
      pathname: `/product/${slug}`,
      product,
      productName: product.fields.productName,
    });
    const html = injectProductSeo(template, seo);
    const outFile = join(outDir, "product", `${slug}.html`);
    await mkdir(dirname(outFile), { recursive: true });
    await writeFile(outFile, html, "utf8");
    pages.push({ slug, outFile, title: seo.title });
  }

  return { outDir, pages };
}

// Flat files (timeline.html, not timeline/index.html) so Netlify serves /timeline without adding a trailing slash.
async function writeRouteHtmlPage(outDir, pathname) {
  const template = await readFile(join(outDir, "index.html"), "utf8");
  const seo = getRouteSeo({ pathname });
  const html = injectProductSeo(template, seo);
  const outFile = join(outDir, `${pathname.slice(1)}.html`);
  await writeFile(outFile, html, "utf8");
  return { outFile, title: seo.title, html };
}

export const writeTimelineHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/timeline");
export const writeBuyersGuideHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/buyers-guide");
export const writeExploreHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/explore");
export const writeCompareHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/compare");
export const writeDealsHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/deals");
export const writeHowWeDecideHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/how-we-decide");
export async function writeNewsHtmlPages({ outDir } = {}) {
  await mkdir(join(outDir, "news"), { recursive: true });
  const pages = [];
  for (const path of getNewsPaths()) {
    pages.push(await writeRouteHtmlPage(outDir, path));
  }
  return pages;
}

export const writePrivacyHtmlPage = ({ outDir } = {}) => writeRouteHtmlPage(outDir, "/privacy");

// Netlify serves 404.html with a real 404 status for unknown addresses. It still loads the app,
// so a product published after the last build keeps working for visitors.
export async function writeNotFoundHtmlPage({ outDir } = {}) {
  const template = await readFile(join(outDir, "index.html"), "utf8");
  const seo = getRouteSeo({ pathname: "/404" });
  const html = removeTag(
    removeTag(injectProductSeo(template, seo), /\s*<link rel="canonical" href="[^"]*"\s*\/?>/),
    /\s*<meta property="og:url" content="[^"]*"\s*\/?>/,
  );
  const outFile = join(outDir, "404.html");
  await writeFile(outFile, html, "utf8");
  return { outFile, title: seo.title, html };
}
