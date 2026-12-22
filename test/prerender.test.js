import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  injectProductSeo,
  writeCompareHtmlPage,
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
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content="Apple Blueprints | Keeping track of Apple's upcoming products" />
    <meta name="twitter:description" content="Track rumored, announced, and released Apple products by year." />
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
  assert.match(html, /"@type":"Product"/);
  assert.match(html, /"@type":"BreadcrumbList"/);
  assert.match(html, /"priceCurrency":"USD"/);
});

test("product HTML prerender skips Contentful when env vars are missing", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    env: {},
    fetchImpl: async () => {
      throw new Error("fetch should not run without Contentful env vars");
    },
  });
  assert.deepEqual(result.pages, []);
});

test("product HTML prerender writes per-product files when Contentful responds", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    env: {
      VITE_CONTENTFUL_SPACE_ID: "space",
      VITE_CONTENTFUL_ACCESS_TOKEN: "token",
    },
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({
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
              images: [{ sys: { id: "asset" } }],
            },
          },
        ],
        includes: {
          Asset: [
            { sys: { id: "asset" }, fields: { file: { url: "//images.ctfassets.net/example/iphone-18-pro.png" } } },
          ],
        },
      }),
    }),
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
  assert.match(html, /Compare two or three Apple products side by side by price, status, and release timing\./);
});

test("product HTML prerender never throws when Contentful fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-prerender-"));
  await writeFile(join(dir, "index.html"), template, "utf8");
  const result = await writeProductHtmlPages({
    outDir: dir,
    env: {
      VITE_CONTENTFUL_SPACE_ID: "space",
      VITE_CONTENTFUL_ACCESS_TOKEN: "token",
    },
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });
  assert.deepEqual(result.pages, []);
});
