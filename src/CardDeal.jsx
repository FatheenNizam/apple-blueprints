import { ExternalLink } from "lucide-react";
import React from "react";
import { buildOutboundDealUrl } from "./affiliates";
import affiliates from "./data/affiliates.json";
import retailers from "./data/retailers.json";
import { DEAL_CONDITIONS, retailerCommunicatesCondition } from "./dealsCatalog";
import { CurrentPrice, ReferencePrice, SavingsBadge } from "./DealPrice";

export function CardDeal({ deal }) {
  const outbound = buildOutboundDealUrl(deal.directUrl, { retailerId: deal.retailerId, affiliates });
  const condition = DEAL_CONDITIONS.find((item) => item.id === deal.condition)?.label ?? deal.condition;
  const store = retailers.retailers.find((item) => item.retailerId === deal.retailerId)?.displayName ?? "the store";
  // "Apple Certified Refurbished" says it already; a store whose name does not gets the condition added.
  const showCondition = !retailerCommunicatesCondition(store, deal.condition);
  const trackClick = () =>
    window.gtag?.("event", "deal_outbound_click", {
      deal_id: deal.dealId,
      product_slug: deal.productSlug,
      retailer_id: deal.retailerId,
      condition: deal.condition,
      current_price: deal.currentPrice,
      currency: deal.currency,
      is_affiliate: outbound.isAffiliate,
      placement: "product",
    });

  return (
    <a className="product-deal" href={outbound.href} target="_blank" rel={outbound.rel} onClick={trackClick}>
      <span className="product-deal-copy">
        {/* The same price row as the Deals page: price, crossed-out price, saving. */}
        <span className="product-deal-price">
          <CurrentPrice deal={deal} className="deals-current-amount" />
          <ReferencePrice deal={deal} />
          <SavingsBadge deal={deal} />
        </span>
        <span className="product-deal-store">{showCondition ? `${store} · ${condition}` : store}</span>
      </span>
      <span className="product-deal-button">
        View deal
        <ExternalLink aria-hidden="true" />
      </span>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
