import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  buildCatalogSnapshot,
  createSnapshot,
  getContentfulConfig,
  normalizeProductsPayload,
  normalizeSiteContentPayload,
} from "../scripts/build-catalog-snapshot.mjs";

const fixtureEnv = {
  VITE_CONTENTFUL_SPACE_ID: "space",
  VITE_CONTENTFUL_ACCESS_TOKEN: "token",
  VITE_CONTENTFUL_ENVIRONMENT_ID: "master",
  VITE_CONTENTFUL_ENTRY_ID: "site-entry",
};

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    text: async () => JSON.stringify(body),
  };
}

function productPage() {
  return {
    total: 1,
    skip: 0,
    limit: 1000,
    items: [
      {
        sys: { id: "product-1", type: "Entry" },
        fields: {
          slug: "iphone-17",
          productName: "iPhone 17",
          images: [{ sys: { type: "Link", linkType: "Asset", id: "asset-1" } }],
          sources: [{ sys: { type: "Link", linkType: "Entry", id: "source-1" } }],
        },
      },
    ],
    includes: {
      Asset: [
        {
          sys: { id: "asset-1", type: "Asset" },
          fields: { file: { url: "//images.ctfassets.net/example/iphone-17.png" } },
        },
      ],
      Entry: [
        {
          sys: { id: "source-1", type: "Entry" },
          fields: { title: "Apple - iPhone 17", url: "https://www.apple.com/iphone-17/" },
        },
      ],
    },
  };
}

function siteContentPage() {
  return {
    items: [
      {
        sys: { id: "site-entry", type: "Entry" },
        fields: {
          menuItems: [{ sys: { type: "Link", linkType: "Entry", id: "menu-1" } }],
          footerItems: [{ sys: { type: "Link", linkType: "Entry", id: "footer-1" } }],
        },
      },
    ],
    includes: {
      Entry: [
        { sys: { id: "menu-1", type: "Entry" }, fields: { title: "Timeline", url: "/" } },
        { sys: { id: "footer-1", type: "Entry" }, fields: { text: "Suggest edit", url: "mailto:edit@example.com" } },
      ],
    },
  };
}

async function writeExistingSnapshot(dir) {
  const snapshot = createSnapshot({
    products: {
      sys: { type: "Array" },
      total: 1,
      skip: 0,
      limit: 1000,
      items: [{ sys: { id: "kept" }, fields: { slug: "kept-product", productName: "Kept Product" } }],
    },
    siteContent: { sys: { id: "site-entry" }, fields: { menuItems: [] } },
    generatedAt: "2026-01-01T00:00:00.000Z",
  });
  const generatedPath = join(dir, "generated.json");
  const publicPath = join(dir, "public.json");
  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  await writeFile(generatedPath, json, "utf8");
  await writeFile(publicPath, json, "utf8");
  return { generatedPath, publicPath, snapshot };
}

test("snapshot config accepts VITE_ and CONTENTFUL_ environment variables", () => {
  assert.equal(getContentfulConfig({}), null);
  assert.deepEqual(
    getContentfulConfig({
      CONTENTFUL_SPACE_ID: "space",
      CONTENTFUL_ACCESS_TOKEN: "token",
      CONTENTFUL_ENTRY_ID: "entry",
    }),
    { space: "space", accessToken: "token", environment: "master", entryId: "entry" },
  );
});

test("normalizes Contentful products and site content into the runtime catalog shape", () => {
  const products = normalizeProductsPayload([productPage()]);
  assert.equal(products.items[0].fields.images[0].fields.file.url, "//images.ctfassets.net/example/iphone-17.png");
  assert.equal(products.items[0].fields.sources[0].fields.title, "Apple - iPhone 17");

  const siteContent = normalizeSiteContentPayload(siteContentPage(), "site-entry");
  assert.equal(siteContent.fields.menuItems[0].fields.title, "Timeline");
  assert.equal(siteContent.fields.footerItems[0].fields.text, "Suggest edit");
});

test("build catalog snapshot writes resolved products and site content", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-snapshot-"));
  const generatedPath = join(dir, "generated.json");
  const publicPath = join(dir, "public.json");
  const calls = [];

  const result = await buildCatalogSnapshot({
    env: fixtureEnv,
    generatedPath,
    publicPath,
    now: () => new Date("2026-12-22T02:00:00.000Z"),
    fetchImpl: async (url) => {
      calls.push(String(url));
      if (String(url).includes("content_type=product")) {
        return jsonResponse(200, productPage());
      }
      return jsonResponse(200, siteContentPage());
    },
  });

  assert.equal(result.fallback, false);
  assert.equal(result.calls, 2);
  assert.equal(calls.length, 2);
  assert.equal(
    calls.every((url) => url.startsWith("https://cdn.contentful.com/")),
    true,
  );

  const written = JSON.parse(await readFile(generatedPath, "utf8"));
  const published = JSON.parse(await readFile(publicPath, "utf8"));
  assert.deepEqual(written, published);
  assert.equal(written.generatedAt, "2026-12-22T02:00:00.000Z");
  assert.equal(written.counts.products, 1);
  assert.equal(written.products.items[0].fields.slug, "iphone-17");
  assert.equal(written.siteContent.fields.footerItems[0].fields.text, "Suggest edit");
});

test("catalog snapshots strip visible USD suffixes from product copy", () => {
  const snapshot = createSnapshot({
    products: {
      sys: { type: "Array" },
      total: 1,
      skip: 0,
      limit: 1000,
      items: [
        {
          sys: { id: "airpods-max", type: "Entry" },
          fields: {
            slug: "airpods-max",
            description: "Headphones priced at $549 USD.",
            features: ["Starting at $549 USD"],
            priceCurrency: "USD",
          },
        },
      ],
    },
    siteContent: null,
    generatedAt: "2026-12-22T02:00:00.000Z",
  });

  assert.equal(snapshot.products.items[0].fields.description, "Headphones priced at $549.");
  assert.deepEqual(snapshot.products.items[0].fields.features, ["Starting at $549"]);
  assert.equal(snapshot.products.items[0].fields.priceCurrency, "USD");
});

test("missing Contentful env vars preserve the existing snapshot", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-snapshot-missing-env-"));
  const { generatedPath, publicPath } = await writeExistingSnapshot(dir);

  const result = await buildCatalogSnapshot({
    env: {},
    generatedPath,
    publicPath,
    fetchImpl: async () => {
      throw new Error("fetch should not run without Contentful env vars");
    },
  });

  assert.equal(result.fallback, true);
  const written = JSON.parse(await readFile(generatedPath, "utf8"));
  assert.equal(written.products.items[0].fields.slug, "kept-product");
  assert.equal(JSON.parse(await readFile(publicPath, "utf8")).products.items[0].fields.slug, "kept-product");
});

for (const status of [429, 403, 402]) {
  test(`Contentful HTTP ${status} preserves the existing snapshot`, async () => {
    const dir = await mkdtemp(join(tmpdir(), `apple-blueprints-snapshot-${status}-`));
    const { generatedPath, publicPath } = await writeExistingSnapshot(dir);

    const result = await buildCatalogSnapshot({
      env: fixtureEnv,
      generatedPath,
      publicPath,
      fetchImpl: async () => jsonResponse(status, { message: "quota blocked" }),
    });

    assert.equal(result.fallback, true);
    const written = JSON.parse(await readFile(generatedPath, "utf8"));
    assert.equal(written.products.items[0].fields.slug, "kept-product");
  });
}

test("network errors preserve the existing snapshot", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-snapshot-network-"));
  const { generatedPath, publicPath } = await writeExistingSnapshot(dir);

  const result = await buildCatalogSnapshot({
    env: fixtureEnv,
    generatedPath,
    publicPath,
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });

  assert.equal(result.fallback, true);
  const written = JSON.parse(await readFile(publicPath, "utf8"));
  assert.equal(written.products.items[0].fields.slug, "kept-product");
});

test("zero products from Contentful preserve the existing snapshot", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-snapshot-empty-"));
  const { generatedPath, publicPath } = await writeExistingSnapshot(dir);

  const result = await buildCatalogSnapshot({
    env: fixtureEnv,
    generatedPath,
    publicPath,
    fetchImpl: async () => jsonResponse(200, { total: 0, skip: 0, limit: 1000, items: [] }),
  });

  assert.equal(result.fallback, true);
  const written = JSON.parse(await readFile(generatedPath, "utf8"));
  assert.equal(written.counts.products, 1);
});
