// Addresses and titles for the news pages. The list is made by scripts/build-news.mjs.
import articles from "./generated/news-index.js";

export const NEWS_PATH = "/news";

export function getArticleSummary(pathname = "") {
  const match = pathname.match(/^\/news\/([^/]+)$/);
  return match ? (articles.find((article) => article.slug === match[1]) ?? null) : null;
}

export function getNewsPaths() {
  return [NEWS_PATH, ...articles.map((article) => `${NEWS_PATH}/${article.slug}`)];
}
