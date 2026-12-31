// Writes the text of news, guide and product pages into their HTML, drawn by the app's own components.
import { readFile, rm, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "vite";
import { readCatalogSnapshot } from "./read-catalog-snapshot.js";
import { getNewsPaths } from "../src/newsData.js";

const WRAPPER = '<div id="wrapper"></div>';
const MODAL = '<div id="modal"></div>';

async function fill(file, empty, filled) {
  const html = await readFile(file, "utf8");
  if (!html.includes(empty)) throw new Error(`No ${empty} in ${file}`);
  // The written text replaces the short stand-in for browsers without scripts.
  const next = html.replace(/\s*<noscript>[\s\S]*?<\/noscript>/, "").replace(empty, () => filled);
  await writeFile(file, next, "utf8");
}

// Built the same way as the site, so pictures get the same addresses as in the browser.
async function buildServerEntry(dir) {
  process.env.NODE_ENV = "production";
  await build({
    configFile: resolve(process.cwd(), "vite.config.js"),
    logLevel: "error",
    build: { ssr: "entry-server.jsx", outDir: dir, copyPublicDir: false },
  });
  return import(pathToFileURL(join(dir, "entry-server.js")).href);
}

export async function writePageContent({ outDir }) {
  const dir = resolve(process.cwd(), ".ssr-build");
  try {
    const { renderPage, renderProduct } = await buildServerEntry(dir);
    const snapshot = await readCatalogSnapshot();
    const paths = [...getNewsPaths(), "/buyers-guide"];
    for (const path of paths) {
      const body = await renderPage(path, snapshot);
      await fill(join(outDir, `${path.slice(1)}.html`), WRAPPER, `<div id="wrapper">${body}</div>`);
    }
    const slugs = snapshot.products.items.map((product) => product.fields.slug).filter(Boolean);
    for (const slug of slugs) {
      const card = await renderProduct(slug, snapshot);
      await fill(join(outDir, "product", `${slug}.html`), MODAL, `<div id="modal" class="is-open"><div data-prerendered>${card}</div></div>`);
    }
    return { count: paths.length + slugs.length };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
