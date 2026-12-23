import { buildOutboundDealUrl } from "./affiliates.js";

export const AMAZON_LABEL = "Check price on Amazon";
export const AMAZON_STATEMENT = "As an Amazon Associate I earn from qualifying purchases.";

// A search link rather than a product ID: it never points at a wrong or retired listing,
// and it shows no Amazon price, which may only come from Amazon's own feed.
export function getAmazonLink(product, affiliates) {
  const { productName, status, availability } = product?.fields ?? {};
  if (!productName || status !== "released" || availability !== "current") {
    return null;
  }
  const name = productName.replace(/\s*\/\s*/g, " ");
  const query = name.startsWith("Apple ") ? name : `Apple ${name}`;
  const link = buildOutboundDealUrl(`https://www.amazon.com/s?k=${encodeURIComponent(query)}`, {
    retailerId: "amazon-us",
    affiliates,
  });
  return link.isAffiliate ? link : null;
}
