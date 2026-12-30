import React from "react";
import { getDealPrice } from "./dealPrice.js";

export function ReferencePrice({ deal }) {
  const { reference } = getDealPrice(deal);
  if (!reference) return null;
  return (
    <del className="deals-reference-price">
      <span className="visually-hidden">Original price {reference}</span>
      <span aria-hidden="true">{reference}</span>
    </del>
  );
}

export function SavingsBadge({ deal }) {
  const { savings } = getDealPrice(deal);
  return savings ? <span className="deals-savings-badge">Save {savings}</span> : null;
}

// Read aloud before the price, so it is not mistaken for the crossed-out one.
export function CurrentPrice({ deal, className }) {
  return (
    <>
      <span className="visually-hidden">Current price </span>
      <span className={className ? `price-amount ${className}` : "price-amount"}>{getDealPrice(deal).current}</span>
    </>
  );
}
