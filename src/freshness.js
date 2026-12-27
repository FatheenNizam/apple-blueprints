// The "Last updated" dates, written by scripts/build-freshness.mjs when the site is built.
import freshness from "./generated/freshness.json";

export const siteUpdatedAt = freshness.site.date ? new Date(freshness.site.date) : null;

export function getProductUpdatedAt(slug) {
  const date = freshness.products[slug]?.date;
  return date ? new Date(date) : null;
}
