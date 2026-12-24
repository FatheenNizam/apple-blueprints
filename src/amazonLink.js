import { getProductCategoryId } from "./exploreCatalog.js";
import { buildOutboundDealUrl } from "./affiliates.js";

export const AMAZON_LABEL = "Check price on Amazon";
export function trackAmazonClick(product, placement) {
  window.gtag?.("event", "amazon_outbound_click", { product_slug: product?.fields?.slug, placement });
}

export const AMAZON_PRICE_NOTICE =
  "Product prices and availability are accurate as of the date/time indicated and are subject to change. Any price and availability information displayed on Amazon.com at the time of purchase will apply to the purchase of this product.";
export const AMAZON_CONTENT_NOTICE =
  "CERTAIN CONTENT THAT APPEARS ON THIS SITE COMES FROM AMAZON. THIS CONTENT IS PROVIDED \u2018AS IS\u2019 AND IS SUBJECT TO CHANGE OR REMOVAL AT ANY TIME.";
export const AMAZON_STATEMENT = "As an Amazon Associate I earn from qualifying purchases.";

// A hand-checked product page when there is one, otherwise a search. No Amazon price is shown, which may only come from Amazon's own feed.
export function getAmazonLink(product, affiliates, curated = []) {
  const { productName, status, availability } = product?.fields ?? {};
  if (!productName || status !== "released" || availability !== "current") {
    return null;
  }
  const name = productName.replace(/\s*\/\s*/g, " ");
  const query = name.startsWith("Apple ") ? name : `Apple ${name}`;
  // A hand-checked product page wins over the search.
  const exact = curated.find((entry) => entry.productSlug === product.fields.slug && !entry.hidden);
  const target = exact
    ? `https://www.amazon.com/dp/${exact.asin}`
    : `https://www.amazon.com/s?k=${encodeURIComponent(query)}`;
  const link = buildOutboundDealUrl(target, {
    retailerId: "amazon-us",
    affiliates,
  });
  return link.isAffiliate ? link : null;
}

/**
 * Amazon's own cards on the Deals page for hand-checked products. They carry no price: Amazon
 * prices may only come from its API, and once it lists a priced deal that card replaces this one.
 */
export function getAmazonCards({ productsBySlug, affiliates, curated = [], deals = [], filters }) {
  if (filters.retailer && filters.retailer !== "amazon-us") return [];
  if (filters.condition && filters.condition !== "new") return [];
  if (filters.priceRange !== "any" || filters.region !== "US") return [];

  const priced = new Set(deals.filter((deal) => deal.retailerId === "amazon-us").map((deal) => deal.productSlug));
  return curated.flatMap(({ productSlug }) => {
    const product = productsBySlug.get(productSlug);
    if (!product || priced.has(productSlug)) return [];
    if (filters.category && getProductCategoryId(product) !== filters.category) return [];
    const name = product.fields.productName.toLowerCase();
    const words = String(filters.query || "").toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.every((word) => name.includes(word))) return [];
    const link = getAmazonLink(product, affiliates, curated);
    return link ? [{ product, link }] : [];
  });
}
