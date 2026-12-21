import {
  BUYERS_GUIDE_DOCUMENT_TITLE,
  BUYERS_GUIDE_PATH,
  DEFAULT_DOCUMENT_TITLE,
  isBuyersGuidePath,
  normalizePathname,
} from "./catalogView.js";

export const SITE_ORIGIN = "https://appleblueprints.com";
export const SITE_NAME = "Apple Blueprints";
export const DEFAULT_DESCRIPTION = "Track rumored, announced, and released Apple products by year.";
export const BUYERS_GUIDE_DESCRIPTION = "See what's good to buy today and what's worth waiting for.";
export const NOT_FOUND_TITLE = "Page not found | Apple Blueprints";
export const NOT_FOUND_DESCRIPTION = "This page could not be found on Apple Blueprints.";

export function getProductSlugFromPath(pathname = "/") {
  const path = normalizePathname(pathname);
  const match = path.match(/^(?:\/buyers-guide)?\/product\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function isKnownAppPath(pathname = "/") {
  const path = normalizePathname(pathname);
  if (path === "/" || path === BUYERS_GUIDE_PATH || path === "/news") {
    return true;
  }

  return Boolean(getProductSlugFromPath(path));
}

export function getCanonicalUrl(pathname = "/") {
  const path = normalizePathname(pathname);
  return path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

function formatSlugLabel(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getRouteSeo({ pathname = "/", productName, productMissing = false } = {}) {
  const path = normalizePathname(pathname);

  if (!isKnownAppPath(path) || productMissing) {
    return {
      title: NOT_FOUND_TITLE,
      description: NOT_FOUND_DESCRIPTION,
      canonicalUrl: getCanonicalUrl(path),
      robots: "noindex,follow",
    };
  }

  const slug = getProductSlugFromPath(path);
  if (slug) {
    const name = productName || formatSlugLabel(slug);
    return {
      title: `${name} | Apple Blueprints`,
      description: `${name} release status, rumors, and details on Apple Blueprints.`,
      canonicalUrl: getCanonicalUrl(path),
      robots: "index,follow",
    };
  }

  if (isBuyersGuidePath(path)) {
    return {
      title: BUYERS_GUIDE_DOCUMENT_TITLE,
      description: BUYERS_GUIDE_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${BUYERS_GUIDE_PATH}`,
      robots: "index,follow",
    };
  }

  return {
    title: DEFAULT_DOCUMENT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: `${SITE_ORIGIN}/`,
    robots: "index,follow",
  };
}

function upsertMeta(attribute, key, content) {
  if (!content) {
    return;
  }

  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement("meta");
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute("content", content);
}

function upsertCanonical(href) {
  let element = document.head.querySelector('link[rel="canonical"]');
  if (!element) {
    element = document.createElement("link");
    element.setAttribute("rel", "canonical");
    document.head.appendChild(element);
  }
  element.setAttribute("href", href);
}

export function applyRouteSeo(seo) {
  if (!seo || typeof document === "undefined") {
    return;
  }

  document.title = seo.title;
  upsertMeta("name", "description", seo.description);
  upsertMeta("name", "robots", seo.robots || "index,follow");
  upsertCanonical(seo.canonicalUrl);
  upsertMeta("property", "og:title", seo.title);
  upsertMeta("property", "og:description", seo.description);
  upsertMeta("property", "og:type", "website");
  upsertMeta("property", "og:url", seo.canonicalUrl);
  upsertMeta("property", "og:site_name", SITE_NAME);
  upsertMeta("name", "twitter:card", "summary");
  upsertMeta("name", "twitter:title", seo.title);
  upsertMeta("name", "twitter:description", seo.description);
}
