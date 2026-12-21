import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("public robots.txt references the production sitemap", async () => {
  const robots = await readFile(join(root, "public/robots.txt"), "utf8");
  assert.match(robots, /User-agent: \*/);
  assert.match(robots, /Allow: \//);
  assert.match(robots, /Sitemap: https:\/\/appleblueprints.com\/sitemap.xml/);
});

test("public sitemap.xml lists the canonical timeline and buyers guide URLs", async () => {
  const sitemap = await readFile(join(root, "public/sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/buyers-guide<\/loc>/);
});

test("web app manifest uses the Apple Blueprints name and real icon paths", async () => {
  const manifest = JSON.parse(await readFile(join(root, "public/site.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Apple Blueprints");
  assert.equal(manifest.short_name, "Apple Blueprints");
  assert.deepEqual(
    manifest.icons.map((icon) => icon.src),
    ["/icons/android-chrome-192x192.png", "/icons/android-chrome-512x512.png"],
  );
});

test("index.html includes default SEO tags and drops legacy trackers", async () => {
  const html = await readFile(join(root, "src/index.html"), "utf8");
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/appleblueprints.com\/"/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /name="twitter:card"/);
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /name="mobile-web-app-capable"/);
  assert.doesNotMatch(html, /apple-mobile-web-app-capable/);
  assert.doesNotMatch(html, /pagead2\.googlesyndication\.com/);
  assert.doesNotMatch(html, /adsbygoogle/);
  assert.doesNotMatch(html, /UA-136496029-2/);
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/contentful/);
  assert.match(html, /G-1XTTKB4HWR/);
});
