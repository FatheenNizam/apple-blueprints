import { getDealSaving } from "./dealPrice.js";

// The deal a product card shows in place of the Amazon price check. Worked out when the site is built,
// so the card opens with it instead of swapping one link for another.
const MAX_AGE_MS = 48 * 60 * 60 * 1000;

/** The cheapest in-stock US deal with a real saving, for each product. */
export function pickCardDeals(deals = []) {
  const picked = {};
  for (const deal of deals) {
    // Amazon prices go out of date within a day, so they are never built into the site.
    if (deal.retailerId === "amazon-us" || deal.region !== "US") continue;
    if (deal.status !== "active" || !deal.inStock || !getDealSaving(deal) || !deal.directUrl) continue;
    const best = picked[deal.productSlug];
    if (best && best.currentPrice <= deal.currentPrice) continue;
    const { dealId, productSlug, retailerId, region, condition, currency, currentPrice } = deal;
    const { referencePrice, referencePriceSource, directUrl, verifiedAt } = deal;
    picked[productSlug] = {
      dealId,
      productSlug,
      retailerId,
      region,
      condition,
      currency,
      currentPrice,
      referencePrice,
      referencePriceSource,
      directUrl,
      verifiedAt,
    };
  }
  return picked;
}

// A deal nobody has checked for two days may be gone, so the card goes back to the Amazon link.
export function getCardDeal(deals, slug, now = Date.now()) {
  const deal = deals?.[slug];
  return deal && now - Date.parse(deal.verifiedAt) < MAX_AGE_MS ? deal : null;
}
