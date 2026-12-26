export const HOME_VIEW = "home";
export const TIMELINE_VIEW = "timeline";
export const BUY_GUIDE_VIEW = "buy-guide";
export const EXPLORE_VIEW = "explore";
export const COMPARE_VIEW = "compare";
export const DEALS_VIEW = "deals";
export const GUIDES_VIEW = "guides";
export const TIMELINE_PATH = "/timeline";
export const BUYERS_GUIDE_PATH = "/buyers-guide";
export const EXPLORE_PATH = "/explore";
export const COMPARE_PATH = "/compare";
export const DEALS_PATH = "/deals";
export const DEFAULT_DOCUMENT_TITLE = "Apple Buying Guide: Buy Now or Wait? | Apple Blueprints";
export const TIMELINE_DOCUMENT_TITLE = "Apple Product Timeline | Apple Blueprints";
export const BUYERS_GUIDE_DOCUMENT_TITLE = "Buyer's Guide | Apple Blueprints";
export const EXPLORE_DOCUMENT_TITLE = "Explore Apple Products | Apple Blueprints";
export const COMPARE_DOCUMENT_TITLE = "Compare Apple Products | Apple Blueprints";
export const DEALS_DOCUMENT_TITLE = "Apple Deals | Apple Blueprints";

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

export function isExplorePath(pathname = "/") {
  const path = normalizePathname(pathname);
  return path === EXPLORE_PATH || path.startsWith(`${EXPLORE_PATH}/`);
}

export function isComparePath(pathname = "/") {
  const path = normalizePathname(pathname);
  return path === COMPARE_PATH || path.startsWith(`${COMPARE_PATH}/`);
}

export function isDealsPath(pathname = "/") {
  const path = normalizePathname(pathname);
  return path === DEALS_PATH || path.startsWith(`${DEALS_PATH}/`);
}

export function getCatalogViewFromPath(pathname = "/") {
  if (isBuyersGuidePath(pathname)) {
    return BUY_GUIDE_VIEW;
  }

  if (isExplorePath(pathname)) {
    return EXPLORE_VIEW;
  }

  if (isComparePath(pathname)) {
    return COMPARE_VIEW;
  }

  if (isDealsPath(pathname)) {
    return DEALS_VIEW;
  }

  if (/^\/(guides|how-we-decide)(\/|$)/.test(normalizePathname(pathname))) {
    return GUIDES_VIEW;
  }

  return normalizePathname(pathname) === "/" ? HOME_VIEW : TIMELINE_VIEW;
}

export function getCatalogHomePath(pathname = "/") {
  if (isBuyersGuidePath(pathname)) {
    return BUYERS_GUIDE_PATH;
  }

  if (isExplorePath(pathname)) {
    return EXPLORE_PATH;
  }

  if (isComparePath(pathname)) {
    return COMPARE_PATH;
  }

  if (isDealsPath(pathname)) {
    return DEALS_PATH;
  }

  return TIMELINE_PATH;
}

export function getProductDetailPath(slug, pathname = "/") {
  if (!slug) {
    return getCatalogHomePath(pathname);
  }

  if (isBuyersGuidePath(pathname)) {
    return `${BUYERS_GUIDE_PATH}/product/${slug}`;
  }

  if (isExplorePath(pathname)) {
    return `${EXPLORE_PATH}/product/${slug}`;
  }

  if (isComparePath(pathname)) {
    return `${COMPARE_PATH}/product/${slug}`;
  }

  if (isDealsPath(pathname)) {
    return `${DEALS_PATH}/product/${slug}`;
  }

  return `/product/${slug}`;
}

export function getCatalogDocumentTitle(pathname = "/") {
  if (isBuyersGuidePath(pathname)) {
    return BUYERS_GUIDE_DOCUMENT_TITLE;
  }

  if (isExplorePath(pathname)) {
    return EXPLORE_DOCUMENT_TITLE;
  }

  if (isComparePath(pathname)) {
    return COMPARE_DOCUMENT_TITLE;
  }

  if (isDealsPath(pathname)) {
    return DEALS_DOCUMENT_TITLE;
  }

  return normalizePathname(pathname) === TIMELINE_PATH ? TIMELINE_DOCUMENT_TITLE : DEFAULT_DOCUMENT_TITLE;
}

export function getLegacyBuyGuideRedirect(search = "") {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const view = params.get("view");
  return view && LEGACY_BUY_GUIDE_VIEWS.has(view) ? BUYERS_GUIDE_PATH : null;
}

const LEGACY_PRODUCT_SLUGS = {
  "magsafe-charger-25w-qi2": "magsafe-charger-25w",
};

export function getLegacyProductRedirect(pathname = "/") {
  const path = normalizePathname(pathname);
  const match = path.match(/^(?:\/(?:buyers-guide|explore|compare|deals))?\/product\/([^/]+)$/);
  if (!match) {
    return null;
  }

  const nextSlug = LEGACY_PRODUCT_SLUGS[decodeURIComponent(match[1])];
  if (!nextSlug) {
    return null;
  }

  return getProductDetailPath(nextSlug, path);
}
