import { getNewsPaths } from "../src/newsData.js";
import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import {
  STATIC_SITEMAP_PATHS,
  buildNewsSitemapXml,
  buildSitemapXml,
  collectSitemapPaths,
  writeSitemap,
} from "../scripts/sitemap.js";

test("static sitemap always includes the timeline, buyers guide, explore, compare, and deals", () => {
  const xml = buildSitemapXml(STATIC_SITEMAP_PATHS);
  assert.match(xml, /https:\/\/appleblueprints.com\//);
  assert.match(xml, /https:\/\/appleblueprints.com\/buyers-guide/);
  assert.match(xml, /https:\/\/appleblueprints.com\/explore/);
  assert.match(xml, /https:\/\/appleblueprints.com\/compare/);
  assert.match(xml, /https:\/\/appleblueprints.com\/deals/);
});

test("sitemap generation skips product URLs when the snapshot is missing", async () => {
  const paths = await collectSitemapPaths({
    snapshotPath: join(tmpdir(), "apple-blueprints-missing-catalog-snapshot.json"),
  });
  assert.deepEqual(paths, ["/", "/timeline", "/buyers-guide", "/explore", "/compare", "/deals", "/privacy", "/how-we-decide", ...getNewsPaths()]);
});

test("sitemap generation adds product routes from the static snapshot", async () => {
  const paths = await collectSitemapPaths({
    snapshot: {
      products: {
        items: [{ fields: { slug: "iphone-18-pro" } }, { fields: { slug: "mac-mini-m6-m5-pro" } }],
      },
    },
  });

  assert.deepEqual(paths, [
    "/",
    "/timeline",
    "/buyers-guide",
    "/explore",
    "/compare",
    "/deals",
    "/privacy",
    "/how-we-decide",
    ...getNewsPaths(),
    "/product/iphone-18-pro",
    "/product/mac-mini-m6-m5-pro",
  ]);
});

test("sitemap generation never throws when the snapshot cannot be read", async () => {
  const dir = await mkdtemp(join(tmpdir(), "apple-blueprints-sitemap-"));
  const outFile = join(dir, "sitemap.xml");
  const result = await writeSitemap({
    outFile,
    snapshotPath: join(dir, "missing-catalog-data.json"),
  });

  assert.deepEqual(result.paths, ["/", "/timeline", "/buyers-guide", "/explore", "/compare", "/deals", "/privacy", "/how-we-decide", ...getNewsPaths()]);
  const xml = await readFile(outFile, "utf8");
  assert.match(xml, /<urlset /);
});

test("news sitemap lists the last two days, or the latest story when nothing is new", () => {
  const xml = buildNewsSitemapXml([
    { slug: "b", title: "B & more", date: "2027-01-05" },
    { slug: "a", title: "A", date: "2027-01-04" },
    { slug: "old", title: "Old", date: "2027-01-01" },
  ]);
  assert.match(xml, /xmlns:news="http:\/\/www\.google\.com\/schemas\/sitemap-news\/0\.9"/);
  assert.match(xml, /<news:title>B &amp; more<\/news:title>/);
  assert.match(xml, /<news:publication_date>2027-01-04<\/news:publication_date>/);
  assert.doesNotMatch(xml, /news\/old/);
  assert.match(buildNewsSitemapXml([{ slug: "old", title: "Old", date: "2027-01-01" }]), /news\/old/);
});
