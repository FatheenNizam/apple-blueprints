// Writes /feed.xml, the News feed Pinterest reads to create pins on its own.
// It stays empty until social posting is approved: set "feedFrom" in content/social.json
// to a date (YYYY-MM-DD) and articles dated that day or later appear.
import { readFile, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { shareFile } from "../src/imageUrl.js";
import { newsFromContent } from "./build-news.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { SITE_ORIGIN } from "./sitemap.js";

const SETTINGS = resolve(dirname(fileURLToPath(import.meta.url)), "..", "content", "social.json");

const escapeXml = (text) =>
  String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

export const feedArticles = (articles, feedFrom) => (
  feedFrom ? articles.filter((article) => article.date >= feedFrom && article.distribute !== false) : []
);

export function rssFeed(items) {
  const entries = items.map(({ slug, title, summary, date, imageBytes, pictureVersion }) => {
    const page = `${SITE_ORIGIN}/news/${slug}`;
    const tracked = `${page}?utm_source=pinterest&utm_medium=social&utm_campaign=news`;
    return [
      "    <item>",
      `      <title>${escapeXml(title)}</title>`,
      `      <link>${escapeXml(tracked)}</link>`,
      `      <guid isPermaLink="true">${page}</guid>`,
      `      <pubDate>${new Date(`${date}T12:00:00Z`).toUTCString()}</pubDate>`,
      `      <description>${escapeXml(summary)}</description>`,
      `      <enclosure url="${SITE_ORIGIN}/media/${shareFile({ slug, pictureVersion })}" length="${imageBytes}" type="image/jpeg" />`,
      "    </item>",
    ].join("\n");
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0">',
    "  <channel>",
    "    <title>Apple Blueprints News</title>",
    `    <link>${SITE_ORIGIN}/news</link>`,
    "    <description>Plain-words Apple buying advice.</description>",
    "    <language>en-us</language>",
    ...entries,
    "  </channel>",
    "</rss>",
    "",
  ].join("\n");
}

export async function writeFeed({ outDir, contentDir = CONTENT_DIR, settingsPath = SETTINGS } = {}) {
  const { feedFrom } = JSON.parse(await readFile(settingsPath, "utf8"));
  const items = [];
  for (const article of feedArticles(newsFromContent(loadContent(contentDir)), feedFrom)) {
    // Pinterest needs a picture; an article without one is left out.
    const picture = await stat(join(outDir, "media", shareFile(article))).catch(() => null);
    if (picture) items.push({ ...article, imageBytes: picture.size });
  }
  await writeFile(join(outDir, "feed.xml"), rssFeed(items), "utf8");
  return { count: items.length };
}
