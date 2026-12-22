import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  STATIC_SITEMAP_PATHS,
  buildSitemapXml,
  collectSitemapPaths,
  getContentfulConfig,
  writeSitemap,
} from "../scripts/sitemap.js";

test("static sitemap always includes the timeline, buyers guide, explore, and compare", () => {
  const xml = buildSitemapXml(STATIC_SITEMAP_PATHS);
  assert.match(xml, /https:\/\/appleblueprints.com\//);
  assert.match(xml, /https:\/\/appleblueprints.com\/buyers-guide/);
  assert.match(xml, /https:\/\/appleblueprints.com\/explore/);
  assert.match(xml, /https:\/\/appleblueprints.com\/compare/);
  assert.equal(getContentfulConfig({}), null);
});

test("sitemap generation skips Contentful when env vars are missing", async () => {
  const paths = await collectSitemapPaths({}, async () => {
    throw new Error("fetch should not run without Contentful env vars");
  });
  assert.deepEqual(paths, ["/", "/buyers-guide", "/explore", "/compare"]);
});

test("sitemap generation adds product routes when Contentful responds", async () => {
  const paths = await collectSitemapPaths(
    {
      VITE_CONTENTFUL_SPACE_ID: "space",
      VITE_CONTENTFUL_ACCESS_TOKEN: "token",
      VITE_CONTENTFUL_ENVIRONMENT_ID: "master",
    },
    async () => ({
      ok: true,
      json: async () => ({
        items: [{ fields: { slug: "iphone-18-pro" } }, { fields: { slug: "mac-mini-m6-m5-pro" } }],
      }),
    }),
  );

  assert.deepEqual(paths, [
    "/",
    "/buyers-guide",
    "/explore",
    "/compare",
    "/product/iphone-18-pro",
    "/product/mac-mini-m6-m5-pro",
  ]);
});

test("sitemap generation never throws when Contentful fails", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-sitemap-"));
  const outFile = join(dir, "sitemap.xml");
  const result = await writeSitemap({
    outFile,
    env: {
      VITE_CONTENTFUL_SPACE_ID: "space",
      VITE_CONTENTFUL_ACCESS_TOKEN: "token",
    },
    fetchImpl: async () => {
      throw new Error("network down");
    },
  });

  assert.deepEqual(result.paths, ["/", "/buyers-guide", "/explore", "/compare"]);
  const xml = await readFile(outFile, "utf8");
  assert.match(xml, /<urlset /);
});
