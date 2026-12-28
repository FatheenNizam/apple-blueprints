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

test("public sitemap.xml lists the canonical timeline, buyers guide, explore, compare, and deals URLs", async () => {
  const sitemap = await readFile(join(root, "public/sitemap.xml"), "utf8");
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/buyers-guide<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/explore<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/compare<\/loc>/);
  assert.match(sitemap, /<loc>https:\/\/appleblueprints.com\/deals<\/loc>/);
});

test("web app manifest uses the Apple Blueprints name and real icon paths", async () => {
  const manifest = JSON.parse(await readFile(join(root, "public/site.webmanifest"), "utf8"));
  assert.equal(manifest.name, "Apple Blueprints");
  assert.equal(manifest.short_name, "Apple Blueprints");
  assert.deepEqual(
    manifest.icons.map((icon) => icon.src),
    [
      "/icons/android-chrome-192x192.png",
      "/icons/android-chrome-512x512.png",
      "/icons/icon-192.png",
      "/icons/icon-512.png",
    ],
  );
  assert.deepEqual(
    manifest.icons.map((icon) => icon.purpose),
    ["any", "any", "maskable", "maskable"],
  );
});

test("Netlify redirects send the archived MagSafe charger slug to the published product", async () => {
  const redirects = await readFile(join(root, "public/_redirects"), "utf8");
  const netlify = await readFile(join(root, "netlify.toml"), "utf8");
  assert.match(redirects, /\/product\/magsafe-charger-25w-qi2\s+\/product\/magsafe-charger-25w\s+301/);
  assert.match(
    redirects,
    /\/buyers-guide\/product\/magsafe-charger-25w-qi2\s+\/buyers-guide\/product\/magsafe-charger-25w\s+301/,
  );
  assert.match(
    redirects,
    /\/explore\/product\/magsafe-charger-25w-qi2\s+\/explore\/product\/magsafe-charger-25w\s+301/,
  );
  assert.match(netlify, /from = "\/product\/magsafe-charger-25w-qi2"/);
  assert.match(netlify, /to = "\/product\/magsafe-charger-25w"/);
  assert.match(netlify, /from = "\/buyers-guide\/product\/magsafe-charger-25w-qi2"/);
  assert.match(netlify, /status = 301/);
});

test("index.html includes default SEO tags and drops legacy trackers", async () => {
  const html = await readFile(join(root, "src/index.html"), "utf8");
  assert.match(html, /<meta name="description"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/appleblueprints.com\/"/);
  assert.match(html, /property="og:title"/);
  assert.match(html, /property="og:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /property="og:image:alt" content="Apple Blueprints"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, /name="twitter:image" content="https:\/\/appleblueprints.com\/og-image.png"/);
  assert.match(html, /name="msapplication-TileColor" content="#001337"/);
  assert.match(html, /application\/ld\+json/);
  assert.match(html, /"logo": "https:\/\/appleblueprints.com\/brand-mark.png"/);
  assert.match(html, /name="mobile-web-app-capable"/);
  assert.doesNotMatch(html, /apple-mobile-web-app-capable/);
  assert.doesNotMatch(html, /pagead2\.googlesyndication\.com/);
  assert.doesNotMatch(html, /adsbygoogle/);
  assert.doesNotMatch(html, /UA-136496029-2/);
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net\/npm\/contentful/);
  assert.match(html, /G-QHG8MF9ZL7/);
});

test("public brand assets include the default social card, mark, and maskable icons", async () => {
  const { existsSync } = await import("node:fs");
  for (const relativePath of [
    "public/favicon.ico",
    "public/favicon-16x16.png",
    "public/favicon-32x32.png",
    "public/apple-touch-icon.png",
    "public/mstile-150x150.png",
    "public/og-image.png",
    "public/brand-mark.png",
    "public/icons/android-chrome-192x192.png",
    "public/icons/android-chrome-512x512.png",
    "public/icons/icon-192.png",
    "public/icons/icon-512.png",
  ]) {
    assert.equal(existsSync(join(root, relativePath)), true, relativePath);
  }
});

test("Google Analytics loads on the live site only", async () => {
  const html = await readFile(new URL("../src/index.html", import.meta.url), "utf8");
  const pattern = html.match(/if \(!\/(.+?)\/\.test\(location\.hostname\)\) return;/);
  assert.ok(pattern, "the tag is limited by host name");
  const live = new RegExp(pattern[1]);
  for (const host of ["appleblueprints.com", "www.appleblueprints.com"]) assert.ok(live.test(host), host);
  for (const host of ["127.0.0.1", "localhost", "deploy-preview-102--appleblueprints.netlify.app"]) {
    assert.ok(!live.test(host), host);
  }
});

test("Instagram bio short links keep their campaign tags", async () => {
  const redirects = await readFile(join(root, "public/_redirects"), "utf8");
  for (const [from, path, content] of [
    ["/ig", "/", "home"],
    ["/ig/deals", "/deals", "deals"],
  ]) {
    const rule = `${from}  ${path}?utm_source=instagram&utm_medium=bio&utm_campaign=profile&utm_content=${content}  302`;
    assert.ok(redirects.split("\n").includes(rule), `missing redirect for ${from}`);
  }
});
