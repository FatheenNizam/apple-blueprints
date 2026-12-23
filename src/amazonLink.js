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

// A search link rather than a product ID: it never points at a wrong or retired listing,
// and it shows no Amazon price, which may only come from Amazon's own feed.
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
