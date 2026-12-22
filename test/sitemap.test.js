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

test("static sitemap always includes the timeline, buyers guide, and explore", () => {
  const xml = buildSitemapXml(STATIC_SITEMAP_PATHS);
  assert.match(xml, /https:\/\/appleblueprints.com\//);
  assert.match(xml, /https:\/\/appleblueprints.com\/buyers-guide/);
  assert.match(xml, /https:\/\/appleblueprints.com\/explore/);
  assert.equal(getContentfulConfig({}), null);
});

test("sitemap generation skips product URLs when the snapshot is missing", async () => {
  const paths = await collectSitemapPaths({
    snapshotPath: join(tmpdir(), "apple-blueprints-missing-catalog-snapshot.json"),
  });
  assert.deepEqual(paths, ["/", "/buyers-guide", "/explore"]);
});

test("sitemap generation adds product routes from the static snapshot", async () => {
  const paths = await collectSitemapPaths({
    snapshot: {
      products: {
        items: [{ fields: { slug: "iphone-18-pro" } }, { fields: { slug: "mac-mini-m6-m5-pro" } }],
      },
    },
  });

  assert.deepEqual(paths, ["/", "/buyers-guide", "/explore", "/product/iphone-18-pro", "/product/mac-mini-m6-m5-pro"]);
});

test("sitemap generation never throws when the snapshot cannot be read", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-sitemap-"));
  const outFile = join(dir, "sitemap.xml");
  const result = await writeSitemap({
    outFile,
    snapshotPath: join(dir, "missing-catalog-data.json"),
  });

  assert.deepEqual(result.paths, ["/", "/buyers-guide", "/explore"]);
  const xml = await readFile(outFile, "utf8");
  assert.match(xml, /<urlset /);
});
