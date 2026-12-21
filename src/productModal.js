import { getProductDateValue, parseCatalogDate } from "./releaseCycle.js";

export function getProductStatusLabel(status = "") {
  if (status === "released") {
    return "Released";
  }
  if (status === "announced") {
    return "Announced";
  }
  if (status === "rumored") {
    return "Rumored";
  }
  return "";
}

export function formatProductHeroDate(product) {
  const value = getProductDateValue(product);
  const ms = parseCatalogDate(value);
  if (ms == null) {
    return "";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function getProductShareUrl(slug, origin = "") {
  if (!slug) {
    return "";
  }

  const base = String(origin || "").replace(/\/$/, "");
  return `${base}/product/${slug}`;
}

export function getPrimaryProductSource(product) {
  const sources = product?.fields?.sources ?? [];
  return sources.find((source) => source?.fields?.url) ?? null;
}
