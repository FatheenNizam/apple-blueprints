import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import sharp from "sharp";

const dist = join(dirname(fileURLToPath(import.meta.url)), "../src/dist");

test("production dist includes robots, sitemap, favicon, and manifest", async (t) => {
  if (!existsSync(join(dist, "robots.txt"))) {
    t.skip("src/dist is missing a fresh build; run npm run build first");
    return;
  }

  const robots = await readFile(join(dist, "robots.txt"), "utf8");
  const sitemap = await readFile(join(dist, "sitemap.xml"), "utf8");
  const manifest = JSON.parse(await readFile(join(dist, "site.webmanifest"), "utf8"));
  const html = await readFile(join(dist, "index.html"), "utf8");

  assert.match(robots, /Sitemap: https:\/\/appleblueprints.com\/sitemap.xml/);
  assert.match(sitemap, /https:\/\/appleblueprints.com\//);
  assert.match(sitemap, /https:\/\/appleblueprints.com\/buyers-guide/);
  assert.match(sitemap, /https:\/\/appleblueprints.com\/explore/);
  assert.match(sitemap, /https:\/\/appleblueprints.com\/compare/);
  assert.match(sitemap, /https:\/\/appleblueprints.com\/deals/);
  const exploreHtml = await readFile(join(dist, "explore.html"), "utf8");
  assert.match(exploreHtml, /Explore Apple Products \| Apple Blueprints/);
  assert.match(exploreHtml, /rel="canonical" href="https:\/\/appleblueprints.com\/explore"/);
  assert.match(exploreHtml, /"CollectionPage"/);
  const compareHtml = await readFile(join(dist, "compare.html"), "utf8");
  assert.match(compareHtml, /Compare Apple Products \| Apple Blueprints/);
  assert.match(compareHtml, /rel="canonical" href="https:\/\/appleblueprints.com\/compare"/);
  const dealsHtml = await readFile(join(dist, "deals.html"), "utf8");
  assert.match(dealsHtml, /Apple Deals \| Apple Blueprints/);
  assert.match(dealsHtml, /rel="canonical" href="https:\/\/appleblueprints.com\/deals"/);
  const dealsSnapshot = await readFile(join(dist, "deals-data.json"), "utf8");
  assert.match(dealsSnapshot, /"deals"/);
  assert.equal(manifest.name, "Apple Blueprints");
  assert.deepEqual(
    manifest.icons.map((icon) => icon.src),
    [
      "/icons/android-chrome-192x192.png",
      "/icons/android-chrome-512x512.png",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
    ],
  );
  assert.equal(existsSync(join(dist, "favicon.ico")), true);
  assert.equal(existsSync(join(dist, "icons/android-chrome-192x192.png")), true);
  assert.equal(existsSync(join(dist, "icons/icon-192.png")), true);
  assert.equal(existsSync(join(dist, "icons/icon-512.png")), true);
  assert.equal(existsSync(join(dist, "og-image.png")), true);
  assert.equal(existsSync(join(dist, "brand-mark.png")), true);
  assert.match(html, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /name="twitter:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(exploreHtml, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(compareHtml, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(dealsHtml, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.equal(existsSync(join(dist, "_headers")), true);
  assert.equal(existsSync(join(dist, "_redirects")), true);
  const redirects = await readFile(join(dist, "_redirects"), "utf8");
  assert.match(redirects, /\/product\/magsafe-charger-25w-qi2\s+\/product\/magsafe-charger-25w\s+301/);
  assert.doesNotMatch(redirects, /^\/\*/m);
  const buyersGuideHtml = await readFile(join(dist, "buyers-guide.html"), "utf8");
  assert.match(buyersGuideHtml, /rel="canonical" href="https:\/\/appleblueprints.com\/buyers-guide"/);
  const notFoundHtml = await readFile(join(dist, "404.html"), "utf8");
  assert.match(notFoundHtml, /name="robots" content="noindex,follow"/);
  assert.doesNotMatch(notFoundHtml, /rel="canonical"/);
  assert.doesNotMatch(html, /pagead2\.googlesyndication\.com/);
  assert.doesNotMatch(html, /UA-136496029-2/);
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/contentful/);
  assert.doesNotMatch(html, /cdn\.contentful\.com/);
  const catalogSnapshot = await readFile(join(dist, "catalog-data.json"), "utf8");
  assert.match(catalogSnapshot, /"products"/);
  const assetDir = join(dist, "assets");
  if (existsSync(assetDir)) {
    const { readdir } = await import("node:fs/promises");
    for (const file of await readdir(assetDir)) {
      if (!file.endsWith(".js")) {
        continue;
      }
      const js = await readFile(join(assetDir, file), "utf8");
      assert.doesNotMatch(js, /cdn\.contentful\.com/);
      assert.doesNotMatch(js, /VITE_CONTENTFUL_ACCESS_TOKEN/);
    }
  }
  assert.match(html, /name="mobile-web-app-capable"/);

  const prerendered = join(dist, "product/iphone-18-pro.html");
  if (existsSync(prerendered)) {
    const productHtml = await readFile(prerendered, "utf8");
    assert.match(productHtml, /iPhone 18 Pro: Release Date, Price, and Features \| Apple Blueprints/);
    assert.match(productHtml, /rel="canonical" href="https:\/\/appleblueprints.com\/product\/iphone-18-pro"/);
    assert.match(productHtml, /"@type":"Product"/);
    assert.match(productHtml, /"@type":"BreadcrumbList"/);
  }
});

test("news, guide and product pages carry their text and large pictures before scripts run", async (t) => {
  if (!existsSync(join(dist, "news-sitemap.xml"))) {
    t.skip("src/dist is missing a fresh build; run npm run build first");
    return;
  }

  const read = (file) => readFile(join(dist, file), "utf8");
  assert.match(await read("robots.txt"), /Sitemap: https:\/\/appleblueprints.com\/news-sitemap.xml/);
  assert.match(await read("news-sitemap.xml"), /<news:title>/);
  assert.match(await read("buyers-guide.html"), /<div id="wrapper"><[\s\S]*href="\/buyers-guide\/product\//);
  assert.match(await read("product/iphone-18-pro.html"), /data-prerendered>[\s\S]*At a glance/);
  for (const file of await readdir(join(dist, "news"))) {
    const html = await read(`news/${file}`);
    assert.match(html, /<meta charset="utf-8"/, file);
    assert.match(html, /max-image-preview:large/, file);
    assert.match(html, /<div id="wrapper"><[\s\S]*<h1/, file);
    const picture = html.match(/property="og:image" content="https:\/\/appleblueprints.com\/([^"]+)"/)[1];
    const { width } = await sharp(join(dist, picture)).metadata();
    assert.ok(width >= 1200, `${file}: share picture is ${width}px wide`);
  }
});
