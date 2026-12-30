import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { feedArticles, rssFeed } from "../scripts/feed.mjs";

const article = { slug: "a-story", title: 'Mac & iPad "news"', summary: "<b>Short</b>", date: "2026-12-26", imageBytes: 10 };

test("the feed is empty until a start date is set", () => {
  assert.deepEqual(feedArticles([article], null), []);
  assert.doesNotMatch(rssFeed([]), /<item>/);
});

test("only articles from the start date on are listed", () => {
  assert.equal(feedArticles([article], "2026-12-26").length, 1);
  assert.equal(feedArticles([article], "2026-12-27").length, 0);
});

test("feed text is escaped and links are tagged for Pinterest", () => {
  const feed = rssFeed([article]);
  assert.match(feed, /Mac &amp; iPad &quot;news&quot;/);
  assert.match(feed, /&lt;b&gt;Short/);
  assert.match(feed, /news\/a-story\?utm_source=pinterest&amp;utm_medium=social/);
  assert.match(feed, /media\/news-a-story\.jpg/);
});

test("the Pinterest ownership tag is on the page template", async () => {
  const html = await readFile(new URL("../src/index.html", import.meta.url), "utf8");
  assert.match(html, /name="p:domain_verify" content="6c85ac15d53e289b8d76ec89db91e2d5"/);
});

test("a new picture version changes the picture address, not the story's identity", () => {
  const feed = rssFeed([{ ...article, pictureVersion: 2 }]);
  assert.match(feed, /media\/news-a-story-2\.jpg/);
  assert.match(feed, /<guid isPermaLink="true">https:\/\/appleblueprints\.com\/news\/a-story<\/guid>/);
});
