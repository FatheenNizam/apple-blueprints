export const TIMELINE_VIEW = "timeline";
export const BUY_GUIDE_VIEW = "buy-guide";
export const BUYERS_GUIDE_PATH = "/buyers-guide";
export const DEFAULT_DOCUMENT_TITLE = "Apple Blueprints | Keeping track of Apple's upcoming products";
export const BUYERS_GUIDE_DOCUMENT_TITLE = "Buyer's Guide | Apple Blueprints";

const LEGACY_BUY_GUIDE_VIEWS = new Set(["buy-or-wait", "buy-guide", "buyers-guide"]);

export function normalizePathname(pathname = "/") {
  const path = String(pathname || "/")
    .split("?")[0]
    .split("#")[0];
  if (path.length > 1 && path.endsWith("/")) {
    return path.slice(0, -1);
  }
  return path || "/";
}

export function isBuyersGuidePath(pathname = "/") {
  const path = normalizePathname(pathname);
  return path === BUYERS_GUIDE_PATH || path.startsWith(`${BUYERS_GUIDE_PATH}/`);
}

export function getCatalogViewFromPath(pathname = "/") {
  return isBuyersGuidePath(pathname) ? BUY_GUIDE_VIEW : TIMELINE_VIEW;
}

export function getCatalogHomePath(pathname = "/") {
  return isBuyersGuidePath(pathname) ? BUYERS_GUIDE_PATH : "/";
}

export function getProductDetailPath(slug, pathname = "/") {
  if (!slug) {
    return getCatalogHomePath(pathname);
  }

  return isBuyersGuidePath(pathname) ? `${BUYERS_GUIDE_PATH}/product/${slug}` : `/product/${slug}`;
}

export function getCatalogDocumentTitle(pathname = "/") {
  return isBuyersGuidePath(pathname) ? BUYERS_GUIDE_DOCUMENT_TITLE : DEFAULT_DOCUMENT_TITLE;
}

export function getLegacyBuyGuideRedirect(search = "") {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const view = params.get("view");
  return view && LEGACY_BUY_GUIDE_VIEWS.has(view) ? BUYERS_GUIDE_PATH : null;
}
