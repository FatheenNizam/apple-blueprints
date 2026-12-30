// The one place deal prices are checked and worded, for every card, list and table that shows one.
// A crossed-out price and a saving appear only for a checked, higher price from the same market.
const MARKET_CURRENCY = { US: "USD", CA: "CAD" };

export function formatDealPriceAmount(amount, currency = "USD") {
  if (amount == null || !Number.isFinite(Number(amount))) {
    return "";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number(amount) % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

/** The saving in the deal's own money, or null when there is no price that can honestly be crossed out. */
export function getDealSaving(deal) {
  const current = deal?.currentPrice;
  const reference = deal?.referencePrice;
  if (!Number.isFinite(current) || !Number.isFinite(reference) || current <= 0) return null;
  // The reference has to come with where and when it was checked, in the currency of the deal's market.
  if (!deal.referencePriceSource || !Number.isFinite(Date.parse(deal.verifiedAt))) return null;
  if (!deal.currency || MARKET_CURRENCY[deal.region] !== deal.currency) return null;
  const saving = Math.round((reference - current) * 100) / 100;
  return saving > 0 ? saving : null;
}

/** The three strings a deal shows. `reference` and `savings` are empty unless the saving is real. */
export function getDealPrice(deal) {
  const saving = getDealSaving(deal);
  return {
    current: formatDealPriceAmount(deal?.currentPrice, deal?.currency || "USD"),
    reference: saving ? formatDealPriceAmount(deal.referencePrice, deal.currency) : "",
    savings: saving ? formatDealPriceAmount(saving, deal.currency) : "",
  };
}
