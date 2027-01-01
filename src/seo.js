import { shareFile } from "./imageUrl.js";
import {
  BUYERS_GUIDE_DOCUMENT_TITLE,
  TIMELINE_DOCUMENT_TITLE,
  TIMELINE_PATH,
  BUYERS_GUIDE_PATH,
  COMPARE_DOCUMENT_TITLE,
  COMPARE_PATH,
  DEALS_DOCUMENT_TITLE,
  DEALS_PATH,
  DEFAULT_DOCUMENT_TITLE,
  EXPLORE_DOCUMENT_TITLE,
  EXPLORE_PATH,
  isBuyersGuidePath,
  isComparePath,
  isDealsPath,
  isExplorePath,
  normalizePathname,
} from "./catalogView.js";
import { NEWS_PATH, getArticleSummary } from "./newsData.js";
import { getEffectiveProductLine, getMainProductLineLabel } from "./productLineHierarchy.js";
import { getJsonLdPrice } from "./productPricing.js";
import { getProductImageUrl } from "./productFacts.js";

export const SITE_ORIGIN = "https://appleblueprints.com";
export const SITE_NAME = "Apple Blueprints";
export const DEFAULT_OG_IMAGE = `${SITE_ORIGIN}/og-image.png`;
export const DEFAULT_OG_IMAGE_WIDTH = "1200";
export const DEFAULT_OG_IMAGE_HEIGHT = "630";
export const DEFAULT_OG_IMAGE_ALT = SITE_NAME;
export const DEFAULT_DESCRIPTION = "Apple Blueprints helps you decide when to buy Apple products, with release dates, rumors and deals.";
export const BUYERS_GUIDE_DESCRIPTION = "See what's good to buy today and what's worth waiting for.";
export const EXPLORE_DESCRIPTION = "Browse Apple products by category, budget, or what's coming next.";
export const COMPARE_DESCRIPTION = "Compare Apple products side by side across specs, deals, and Buyer's Guide timing.";
export const TIMELINE_DESCRIPTION = "Track rumored, announced, and released Apple products by year.";
export const DEALS_DESCRIPTION =
  "See verified Apple deals with current prices, original prices, and plain-language buying guidance.";
export const NOT_FOUND_TITLE = "Page not found | Apple Blueprints";
export const NOT_FOUND_DESCRIPTION = "This page could not be found on Apple Blueprints.";
export const PRODUCT_TITLE_SUFFIX = "Release Date, Price, and Features | Apple Blueprints";
export const META_DESCRIPTION_MAX_LENGTH = 155;
// Lets search and Discover show the large picture.
export const INDEX_ROBOTS = "index,follow,max-image-preview:large";
// Search titles for the pages people already find. Each one holds only while the product keeps that status.
const PRODUCT_TITLES = {
  "apple-tv-4k": { status: "released", title: "Apple TV 4K (2nd generation): Discontinued, Newer Model Out" },
  "apple-watch-series-12": { status: "released", title: "Apple Watch Series 12: Price, Release Date, Buy or Wait" },
  "iphone-air-2": { status: "rumored", title: "iPhone Air 2: Rumored Release Date and Features" },
  "ipad-air-2027": { status: "rumored", title: "iPad Air (2027): Rumored Release Date and Features" },
  "ipad-pro-2027": { status: "rumored", title: "iPad Pro (2027): Rumored Release Date and Features" },
  "homepod-3rd-generation": { status: "rumored", title: "HomePod (3rd generation): What Is Rumored So Far" },
};

export function getProductSlugFromPath(pathname = "/") {
  const path = normalizePathname(pathname);
  const match = path.match(/^(?:\/(?:buyers-guide|explore|compare|deals))?\/product\/([^/]+)$/);
  return match ? decodeURIComponent(match[1]) : null;
}

export function isKnownAppPath(pathname = "/") {
  const path = normalizePathname(pathname);
  if (
    path === "/" ||
    path === TIMELINE_PATH ||
    path === BUYERS_GUIDE_PATH ||
    path === EXPLORE_PATH ||
    path === COMPARE_PATH ||
    path === DEALS_PATH ||
    path === NEWS_PATH ||
    getArticleSummary(path) ||
    path === "/privacy" ||
    path === "/how-we-decide"
  ) {
    return true;
  }

  return Boolean(getProductSlugFromPath(path));
}

export function getExploreJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["WebPage", "CollectionPage"],
    name: "Explore Apple Products",
    description: EXPLORE_DESCRIPTION,
    url: `${SITE_ORIGIN}${EXPLORE_PATH}`,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };
}

export function getCompareJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: "Compare Apple Products",
    description: COMPARE_DESCRIPTION,
    url: `${SITE_ORIGIN}${COMPARE_PATH}`,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };
}

export function getDealsJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": ["WebPage", "CollectionPage"],
    name: "Apple Deals",
    description: DEALS_DESCRIPTION,
    url: `${SITE_ORIGIN}${DEALS_PATH}`,
    isPartOf: {
      "@type": "WebSite",
      name: SITE_NAME,
      url: `${SITE_ORIGIN}/`,
    },
  };
}

export function getCanonicalUrl(pathname = "/") {
  const path = normalizePathname(pathname);
  const slug = getProductSlugFromPath(path);
  if (slug) {
    return `${SITE_ORIGIN}/product/${slug}`;
  }
  return path === "/" ? `${SITE_ORIGIN}/` : `${SITE_ORIGIN}${path}`;
}

export function trimMetaDescription(text, maxLength = META_DESCRIPTION_MAX_LENGTH) {
  const normalized = String(text || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!normalized) {
    return "";
  }
  if (normalized.length <= maxLength) {
    return normalized;
  }

  const slice = normalized.slice(0, maxLength);
  const lastSpace = slice.lastIndexOf(" ");
  const trimmed = (lastSpace >= 40 ? slice.slice(0, lastSpace) : slice).trim();
  return trimmed.replace(/[.,;:]+$/, "");
}

export function getProductDocumentTitle(productName) {
  const name = String(productName || "").trim() || "Product";
  return `${name}: ${PRODUCT_TITLE_SUFFIX}`;
}

function formatSlugLabel(slug) {
  return String(slug || "")
    .split("-")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getProductJsonLd(product, { canonicalUrl, imageUrl } = {}) {
  const name = product?.fields?.productName || "";
  const description = product?.fields?.description || "";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description,
    brand: {
      "@type": "Brand",
      name: "Apple",
    },
  };

  if (imageUrl) {
    jsonLd.image = imageUrl;
  }

  const price = getJsonLdPrice(product);
  if (product?.fields?.status === "released" && price) {
    jsonLd.offers = {
      "@type": "Offer",
      priceCurrency: "USD",
      price,
      url: canonicalUrl,
    };
  }

  return jsonLd;
}

export function getBreadcrumbJsonLd(product, { canonicalUrl } = {}) {
  const name = product?.fields?.productName || "";
  const category = getMainProductLineLabel(getEffectiveProductLine(product));
  const items = [
    {
      "@type": "ListItem",
      position: 1,
      name: "Timeline",
      item: `${SITE_ORIGIN}${TIMELINE_PATH}`,
    },
  ];

  if (category) {
    items.push({
      "@type": "ListItem",
      position: 2,
      name: category,
      item: `${SITE_ORIGIN}${TIMELINE_PATH}`,
    });
  }

  items.push({
    "@type": "ListItem",
    position: items.length + 1,
    name,
    item: canonicalUrl,
  });

  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items,
  };
}

export function getRouteSeo({ pathname = "/", product, productName, productMissing = false } = {}) {
  const path = normalizePathname(pathname);

  if (!isKnownAppPath(path) || productMissing) {
    return {
      title: NOT_FOUND_TITLE,
      description: NOT_FOUND_DESCRIPTION,
      canonicalUrl: getCanonicalUrl(path),
      robots: "noindex,follow",
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [],
      ogType: "website",
    };
  }

  const slug = getProductSlugFromPath(path);
  if (slug) {
    const name = product?.fields?.productName || productName || formatSlugLabel(slug);
    const description =
      trimMetaDescription(product?.fields?.description) ||
      `${name} release status, rumors, and details on Apple Blueprints.`;
    const canonicalUrl = `${SITE_ORIGIN}/product/${slug}`;
    const productImage = getProductImageUrl(product);
    // Sharing and search previews need a full address.
    const productImageUrl = productImage.startsWith("/") ? `${SITE_ORIGIN}${productImage}` : productImage;
    const imageUrl = productImageUrl || DEFAULT_OG_IMAGE;
    const jsonLd = product
      ? [
          getProductJsonLd(product, { canonicalUrl, imageUrl: productImageUrl }),
          getBreadcrumbJsonLd(product, { canonicalUrl }),
        ]
      : [];

    return {
      title:
        PRODUCT_TITLES[slug] && PRODUCT_TITLES[slug].status === product?.fields?.status
          ? `${PRODUCT_TITLES[slug].title} | ${SITE_NAME}`
          : getProductDocumentTitle(name),
      description,
      canonicalUrl,
      robots: INDEX_ROBOTS,
      imageUrl,
      jsonLd,
      ogType: "product",
    };
  }

  const article = getArticleSummary(path);
  if (article || path === NEWS_PATH) {
    // Made from the article's product pictures by scripts/build-images.mjs.
    const shareImage = article?.hasPicture ? `${SITE_ORIGIN}/media/${shareFile(article)}` : DEFAULT_OG_IMAGE;
    const canonicalUrl = `${SITE_ORIGIN}${path}`;
    return {
      title: article ? `${article.title} | Apple Blueprints` : "What's new | Apple Blueprints",
      description: article ? article.summary : "Buying advice, refurbished deals, rumored releases and Apple announcements.",
      canonicalUrl,
      robots: INDEX_ROBOTS,
      imageUrl: shareImage,
      jsonLd: article
        ? [
            {
              "@context": "https://schema.org",
              "@type": "Article",
              headline: article.title,
              datePublished: article.date,
              mainEntityOfPage: canonicalUrl,
              image: shareImage,
              author: { "@type": "Organization", name: SITE_NAME, url: SITE_ORIGIN },
            },
          ]
        : [],
      ogType: article ? "article" : "website",
    };
  }

  if (path === "/how-we-decide") {
    return {
      title: "How we decide: buy now or wait | Apple Blueprints",
      description: "How Apple Blueprints gets to Buy now or Wait, where the facts come from and how it makes money.",
      canonicalUrl: `${SITE_ORIGIN}/how-we-decide`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [],
      ogType: "website",
    };
  }

  if (path === "/privacy") {
    return {
      title: "Privacy Policy | Apple Blueprints",
      description: "What Apple Blueprints collects when you visit, and how cookies and affiliate links work.",
      canonicalUrl: `${SITE_ORIGIN}/privacy`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [],
      ogType: "website",
    };
  }

  if (isBuyersGuidePath(path)) {
    return {
      title: BUYERS_GUIDE_DOCUMENT_TITLE,
      description: BUYERS_GUIDE_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${BUYERS_GUIDE_PATH}`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [],
      ogType: "website",
    };
  }

  if (isExplorePath(path) && path === EXPLORE_PATH) {
    return {
      title: EXPLORE_DOCUMENT_TITLE,
      description: EXPLORE_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${EXPLORE_PATH}`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [getExploreJsonLd()],
      ogType: "website",
    };
  }

  if (isComparePath(path) && path === COMPARE_PATH) {
    return {
      title: COMPARE_DOCUMENT_TITLE,
      description: COMPARE_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${COMPARE_PATH}`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [getCompareJsonLd()],
      ogType: "website",
    };
  }

  if (isDealsPath(path) && path === DEALS_PATH) {
    return {
      title: DEALS_DOCUMENT_TITLE,
      description: DEALS_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${DEALS_PATH}`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [getDealsJsonLd()],
      ogType: "website",
    };
  }

  if (path === TIMELINE_PATH) {
    return {
      title: TIMELINE_DOCUMENT_TITLE,
      description: TIMELINE_DESCRIPTION,
      canonicalUrl: `${SITE_ORIGIN}${TIMELINE_PATH}`,
      robots: INDEX_ROBOTS,
      imageUrl: DEFAULT_OG_IMAGE,
      jsonLd: [],
      ogType: "website",
    };
  }

  return {
    title: DEFAULT_DOCUMENT_TITLE,
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: `${SITE_ORIGIN}/`,
    robots: INDEX_ROBOTS,
    imageUrl: DEFAULT_OG_IMAGE,
    jsonLd: [],
    ogType: "website",
  };
}

function upsertMeta(attribute, key, content) {
  if (!content) {
    const existing = document.head.querySelector(`meta[${attribute}="${key}"]`);
    existing?.remove();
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

function upsertJsonLd(id, data) {
  const existing = document.getElementById(id);
  if (!data) {
    existing?.remove();
    return;
  }

  const element = existing ?? document.createElement("script");
  element.id = id;
  element.type = "application/ld+json";
  element.textContent = JSON.stringify(data);
  if (!existing) {
    document.head.appendChild(element);
  }
}

export function applyRouteSeo(seo) {
  if (!seo || typeof document === "undefined") {
    return;
  }

  document.title = seo.title;
  upsertMeta("name", "description", seo.description);
  upsertMeta("name", "robots", seo.robots || INDEX_ROBOTS);
  upsertCanonical(seo.canonicalUrl);
  upsertMeta("property", "og:title", seo.title);
  upsertMeta("property", "og:description", seo.description);
  upsertMeta("property", "og:type", seo.ogType || (seo.jsonLd?.[0]?.["@type"] === "Product" ? "product" : "website"));
  upsertMeta("property", "og:url", seo.canonicalUrl);
  upsertMeta("property", "og:site_name", SITE_NAME);
  upsertMeta("property", "og:image", seo.imageUrl || "");
  const usesDefaultOgImage = seo.imageUrl === DEFAULT_OG_IMAGE;
  upsertMeta("property", "og:image:width", usesDefaultOgImage ? DEFAULT_OG_IMAGE_WIDTH : "");
  upsertMeta("property", "og:image:height", usesDefaultOgImage ? DEFAULT_OG_IMAGE_HEIGHT : "");
  upsertMeta("property", "og:image:alt", seo.imageUrl ? (usesDefaultOgImage ? DEFAULT_OG_IMAGE_ALT : seo.title) : "");
  upsertMeta("name", "twitter:card", seo.imageUrl ? "summary_large_image" : "summary");
  upsertMeta("name", "twitter:title", seo.title);
  upsertMeta("name", "twitter:description", seo.description);
  upsertMeta("name", "twitter:image", seo.imageUrl || "");
  upsertJsonLd("product-jsonld", seo.jsonLd?.[0] ?? null);
  upsertJsonLd("breadcrumb-jsonld", seo.jsonLd?.[1] ?? null);
}
