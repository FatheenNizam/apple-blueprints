import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  injectProductSeo,
  writeCompareHtmlPage,
  writeDealsHtmlPage,
  writeExploreHtmlPage,
  writeProductHtmlPages,
} from "../scripts/prerender.js";
import { getRouteSeo } from "../src/seo.js";

const template = `<!doctype html>
<html>
  <head>
    <title>Apple Blueprints | Keeping track of Apple's upcoming products</title>
    <meta name="description" content="Track rumored, announced, and released Apple products by year." />
    <meta name="robots" content="index,follow" />
    <link rel="canonical" href="https://appleblueprints.com/" />
    <meta property="og:title" content="Apple Blueprints | Keeping track of Apple's upcoming products" />
    <meta property="og:description" content="Track rumored, announced, and released Apple products by year." />
    <meta property="og:type" content="website" />
    <meta property="og:url" content="https://appleblueprints.com/" />
    <meta property="og:image" content="https://appleblueprints.com/og-image.png" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta property="og:image:alt" content="Apple Blueprints" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="Apple Blueprints | Keeping track of Apple's upcoming products" />
    <meta name="twitter:description" content="Track rumored, announced, and released Apple products by year." />
    <meta name="twitter:image" content="https://appleblueprints.com/og-image.png" />
  </head>
  <body>
    <div id="wrapper"></div>
  </body>
</html>
`;

test("prerender injects product title, canonical, image, and JSON-LD", () => {
  const seo = getRouteSeo({
    pathname: "/product/iphone-18-pro",
    product: {
      fields: {
        productName: "iPhone 18 Pro",
        description: "The iPhone 18 Pro introduces a 48MP Fusion Main camera.",
        slug: "iphone-18-pro",
        status: "released",
        startingPrice: 1199,
        productLine: "iPhone Pro",
        images: [{ fields: { file: { url: "//images.ctfassets.net/example/iphone-18-pro.png" } } }],
      },
    },
  });
  const html = injectProductSeo(template, seo);
  assert.match(html, /<title>iPhone 18 Pro: Release Date, Price, and Features \| Apple Blueprints<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/appleblueprints.com\/product\/iphone-18-pro"/);
  assert.match(html, /property="og:image" content="https:\/\/images.ctfassets.net\/example\/iphone-18-pro.png"/);
  assert.match(html, /name="twitter:image" content="https:\/\/images.ctfassets.net\/example\/iphone-18-pro.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.doesNotMatch(html, /property="og:image:width"/);
  assert.match(html, /"@type":"Product"/);
  assert.match(html, /"@type":"BreadcrumbList"/);
  assert.match(html, /"priceCurrency":"USD"/);
});

test("product HTML prerender skips pages when the snapshot is missing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    snapshotPath: join(dir, "missing-catalog-data.json"),
  });
  assert.deepEqual(result.pages, []);
});

test("product HTML prerender writes per-product files from the static snapshot", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    snapshot: {
      products: {
        items: [
          {
            sys: { id: "entry" },
            fields: {
              slug: "iphone-18-pro",
              productName: "iPhone 18 Pro",
              description: "The iPhone 18 Pro introduces a 48MP Fusion Main camera.",
              status: "released",
              startingPrice: 1199,
              productLine: "iPhone Pro",
              images: [
                { sys: { id: "asset" }, fields: { file: { url: "//images.ctfassets.net/example/iphone-18-pro.png" } } },
              ],
            },
          },
        ],
      },
    },
  });

  assert.equal(result.pages.length, 1);
  const html = await readFile(join(dir, "product/iphone-18-pro/index.html"), "utf8");
  assert.match(html, /iPhone 18 Pro: Release Date, Price, and Features/);
});

test("explore HTML prerender writes collection metadata without Contentful", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-explore-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeExploreHtmlPage({ outDir: dir });
  const html = await readFile(join(dir, "explore/index.html"), "utf8");
  assert.equal(result.title, "Explore Apple Products | Apple Blueprints");
  assert.match(html, /<title>Explore Apple Products \| Apple Blueprints<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/appleblueprints.com\/explore"/);
  assert.match(html, /property="og:type" content="website"/);
  assert.match(html, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="twitter:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /"CollectionPage"/);
  assert.match(html, /Browse Apple products by category, budget, or what's coming next\./);
});

test("compare HTML prerender writes page metadata without Contentful", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-compare-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeCompareHtmlPage({ outDir: dir });
  const html = await readFile(join(dir, "compare/index.html"), "utf8");
  assert.equal(result.title, "Compare Apple Products | Apple Blueprints");
  assert.match(html, /<title>Compare Apple Products \| Apple Blueprints<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/appleblueprints.com\/compare"/);
  assert.match(html, /property="og:type" content="website"/);
  assert.match(html, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /Compare Apple products side by side across specs, deals, and Buyer's Guide timing\./);
});

test("deals HTML prerender writes page metadata without Contentful", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-deals-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeDealsHtmlPage({ outDir: dir });
  const html = await readFile(join(dir, "deals/index.html"), "utf8");
  assert.equal(result.title, "Apple Deals | Apple Blueprints");
  assert.match(html, /<title>Apple Deals \| Apple Blueprints<\/title>/);
  assert.match(html, /rel="canonical" href="https:\/\/appleblueprints.com\/deals"/);
  assert.match(html, /property="og:type" content="website"/);
  assert.match(html, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(
    html,
    /See verified Apple deals with current prices, original prices, and plain-language buying guidance\./,
  );
});

test("product HTML prerender never throws when the snapshot cannot be read", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    snapshotPath: join(dir, "missing-catalog-data.json"),
  });
  assert.deepEqual(result.pages, []);
});
