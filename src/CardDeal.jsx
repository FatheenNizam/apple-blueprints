import { ExternalLink } from "lucide-react";
import React from "react";
import { buildOutboundDealUrl } from "./affiliates";
import affiliates from "./data/affiliates.json";
import { DEAL_CONDITIONS, formatDealPrice, getRetailerShortName } from "./dealsCatalog";

export function CardDeal({ deal }) {
  const outbound = buildOutboundDealUrl(deal.directUrl, { retailerId: deal.retailerId, affiliates });
  const condition = DEAL_CONDITIONS.find((item) => item.id === deal.condition)?.label ?? deal.condition;
  const store = getRetailerShortName({ retailerId: deal.retailerId });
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
      <span className="product-deal-price">
        {formatDealPrice(deal.currentPrice, deal.currency)} ·{" "}
        <span className="product-deal-save">Save {formatDealPrice(deal.savingsAmount, deal.currency)}</span>
      </span>
      <span className="product-deal-store">
        {condition} at {store}
        <ExternalLink aria-hidden="true" />
      </span>
      <span className="visually-hidden"> (opens in a new tab)</span>
    </a>
  );
}
