import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("browser catalog modules never call the Contentful CDA", async () => {
  const files = [
    "src/fetchProductsData.js",
    "src/fetchSiteContentData.js",
    "src/catalogSnapshot.js",
    "src/App.jsx",
    "src/Compare.jsx",
    "src/compareCatalog.js",
    "src/Deals.jsx",
    "src/dealsCatalog.js",
    "src/dealsSnapshot.js",
    "src/affiliates.js",
    "src/RetailerIcon.jsx",
    "src/ExternalLinkIcon.jsx",
    "src/index.jsx",
    "scripts/sitemap.js",
    "scripts/prerender.js",
    "scripts/prerender-build.js",
    "scripts/sync-deals.mjs",
    "scripts/validate-deals.mjs",
    "scripts/build-deals-snapshot.mjs",
  ];

  for (const file of files) {
    const source = await readFile(join(root, file), "utf8");
    assert.doesNotMatch(source, /cdn\.contentful\.com/);
    assert.doesNotMatch(source, /contentfulClient/);
    assert.doesNotMatch(source, /VITE_CONTENTFUL_ACCESS_TOKEN/);
    assert.doesNotMatch(source, /from ["']contentful["']/);
  }
});

test("runtime contentful client was removed from the browser source", async () => {
  await assert.rejects(() => readFile(join(root, "src/contentfulClient.js"), "utf8"));
});

test("committed catalog snapshot has the runtime products and site content shape", async () => {
  const snapshot = JSON.parse(await readFile(join(root, "src/generated/catalog-data.json"), "utf8"));
  const published = JSON.parse(await readFile(join(root, "public/catalog-data.json"), "utf8"));
  assert.equal(typeof snapshot.generatedAt, "string");
  assert.equal(typeof snapshot.counts?.products, "number");
  assert.equal(Array.isArray(snapshot.products?.items), true);
  assert.equal(snapshot.products.sys?.type, "Array");
  assert.equal(snapshot.counts.products, snapshot.products.items.length);
  assert.equal(snapshot.products.items.length > 0, true);
  assert.equal(Boolean(snapshot.siteContent?.fields), true);
  assert.deepEqual(published.counts, snapshot.counts);

  const visibleUsdPrice = /\$[0-9][0-9,]*(?:\.[0-9]+)?\s+USD\b/;
  for (const catalog of [snapshot, published]) {
    for (const product of catalog.products.items) {
      const fields = product.fields ?? {};
      assert.equal(visibleUsdPrice.test(fields.description || ""), false, fields.slug);
      for (const feature of fields.features ?? []) {
        assert.equal(visibleUsdPrice.test(String(feature)), false, `${fields.slug}: ${feature}`);
      }
      if (fields.priceCurrency) {
        assert.equal(fields.priceCurrency, "USD");
      }
    }
  }
});
