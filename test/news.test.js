import test from "node:test";
import assert from "node:assert/strict";
import { cp, mkdtemp } from "node:fs/promises";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { makeValidator } from "../scripts/apple-news-bot.mjs";
import { newsFromContent } from "../scripts/build-news.mjs";
import { CONTENT_DIR, loadContent, toManagementEntry } from "../scripts/content-store.mjs";
import { draftNews, runDraftNews } from "../scripts/draft-news.mjs";
import { parseBody } from "../src/newsSections.js";
import { postSocial } from "../scripts/post-social.mjs";

const content = loadContent();

function product(slug, fields = {}) {
  return {
    sys: { id: slug },
    fields: { slug, productName: slug, productLine: "iPad", status: "released", availability: "current", releasedDate: "2026-01-10", ...fields },
  };
}

test("the first run only takes note; nothing is drafted", () => {
  const result = draftNews({ products: [product("a", { announcedDate: "2026-12-20" })], state: null, now: new Date("2026-12-22") });
  assert.deepEqual(result.drafts, []);
  assert.deepEqual(result.state.announced, ["a"]);
});

test("a new announcement is drafted once, from the product's own facts", () => {
  const products = [product("new-ipad", { announcedDate: "2026-12-20", releasedDate: "2026-12-21", startingPrice: 1099 })];
  const first = draftNews({ products, state: { announced: [], advice: {}, roundup: "2026-12" }, now: new Date("2026-12-22") });
  assert.equal(first.drafts.length, 1);
  assert.match(first.drafts[0].body.join(" "), /December 20, 2026.*\$1,099/);
  assert.deepEqual(draftNews({ products, state: first.state, now: new Date("2026-12-23") }).drafts, []);
});

test("advice turning cautious is drafted; advice staying put is not", () => {
  const products = [product("old", { releasedDate: "2024-01-10" }), product("older", { releasedDate: "2023-01-10", availability: "discontinued" })];
  const now = new Date("2026-12-22");
  const { state } = draftNews({ products, state: null, now });
  assert.ok(["caution", "wait"].includes(state.advice.old), state.advice.old);
  assert.deepEqual(draftNews({ products, state, now }).drafts, []);
  const changed = draftNews({ products, state: { ...state, advice: { old: "buy" } }, now });
  assert.deepEqual(changed.drafts.map((d) => d.slug), ["2026-12-22-time-to-wait"]);
});

test("a buy-or-wait roundup is drafted once a month, one product per line", () => {
  const products = [
    product("ipad-old", { releasedDate: "2024-01-10" }),
    product("mac-new", { productLine: "iMac", releasedDate: "2026-12-01" }),
    product("case", { productLine: "Accessory", releasedDate: "2026-12-01" }),
  ];
  const { state } = draftNews({ products, state: null, now: new Date("2026-12-22") });
  assert.deepEqual(draftNews({ products, state, now: new Date("2026-12-28") }).drafts, []);
  const january = draftNews({ products, state, now: new Date("2027-01-01") });
  const [roundup] = january.drafts.filter((d) => d.slug === "2027-01-01-buy-now-or-wait-january");
  assert.deepEqual([...roundup.products].sort(), ["ipad-old", "mac-new"]);
  assert.deepEqual(draftNews({ products, state: january.state, now: new Date("2027-01-02") }).drafts, []);
});

test("drafts are valid articles that stay off the site and cannot be posted", async () => {
  const dir = await mkdtemp(join(tmpdir(), "news-"));
  await cp(CONTENT_DIR, dir, { recursive: true, filter: (source) => !source.endsWith("media") });
  const published = newsFromContent(loadContent(dir)).length;
  fs.writeFileSync(join(dir, "news-state.json"), JSON.stringify({ announced: [], advice: {} }));
  // A day just after a real announcement in the catalog.
  const written = runDraftNews({ contentDir: dir, now: new Date("2026-10-28T12:00:00Z") });
  assert.ok(written.length > 0);
  const after = loadContent(dir);
  assert.equal(newsFromContent(after).length, published);
  const validate = makeValidator({ contentTypes: after.model.contentTypes, locales: after.model.locales, lookup: () => null, all: () => [] });
  for (const slug of written) {
    const entry = after.entries.find((e) => e.type === "article" && e.fields.slug === slug);
    assert.deepEqual(validate("article", toManagementEntry(after.model, entry).fields, true, entry.id), [], slug);
    await assert.rejects(() => postSocial(slug, { contentDir: dir, dryRun: true }), /never posted/);
  }
});

test("published articles mention only real products and fit a social post", () => {
  const slugs = new Set(content.entries.filter((e) => e.type === "product").map((e) => e.fields.slug));
  for (const entry of content.entries.filter((e) => e.type === "article")) {
    for (const slug of entry.fields.products ?? []) assert.ok(slugs.has(slug), `${entry.fields.slug}: ${slug}`);
    // Every picture asked for in the text is in the article's product list.
    for (const slug of parseBody(entry.fields.body).sections.flatMap((section) => section.products)) {
      assert.ok(entry.fields.products.includes(slug), `${entry.fields.slug}: ${slug}`);
    }
    assert.ok(entry.fields.socialPost.length <= 256, entry.fields.slug);
  }
});

test("a Bluesky post carries the picture, and is sent only once (no real network)", async (t) => {
  const dir = await mkdtemp(join(tmpdir(), "news-post-"));
  await cp(CONTENT_DIR, dir, { recursive: true, filter: (source) => !source.endsWith("media") });
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    sent.push({ url: String(url), body: options.body });
    if (String(url).endsWith(".jpg")) return new Response(new Uint8Array(10), { headers: { "content-type": "image/jpeg" } });
    if (String(url).endsWith("uploadBlob")) return Response.json({ blob: { ref: "picture" } });
    return Response.json({ accessJwt: "token", did: "did:example", uri: "at://post" });
  });
  const slug = "2026-12-26-buy-now-or-wait-december";
  const env = { BLUESKY_HANDLE: "example.bsky.social", BLUESKY_APP_PASSWORD: "example" };
  await postSocial(slug, { contentDir: dir, env });
  const record = JSON.parse(sent.at(-1).body).record;
  assert.deepEqual(record.embed.external.thumb, { ref: "picture" });
  const count = sent.length;
  await postSocial(slug, { contentDir: dir, env });
  assert.equal(sent.slice(count).filter(({ url }) => url.includes("/xrpc/")).length, 0);
});
