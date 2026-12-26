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
  const first = draftNews({ products, state: { announced: [], advice: {} }, now: new Date("2026-12-22") });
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
    assert.ok(entry.fields.socialPost.length <= 256, entry.fields.slug);
  }
});
