import React from "react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { formatStartingPrice, getAvailabilityLabel } from "./productPricing";

export function ProductStartingPrice({ amount, entryId, className = "product-starting-price" }) {
  const label = formatStartingPrice(amount);
  if (!label) {
    return null;
  }

  const fieldProps = entryId ? ContentfulLivePreview.getProps({ entryId, fieldId: "startingPrice" }) : undefined;

  return (
    <span className={className} {...fieldProps}>
      {label}
    </span>
  );
}

export function ProductAvailabilityBadge({ availability, entryId, compact = false }) {
  const label = getAvailabilityLabel(availability);
  if (!label) {
    return null;
  }

  const fieldProps = entryId ? ContentfulLivePreview.getProps({ entryId, fieldId: "availability" }) : undefined;

  return (
    <span className={`product-availability-badge is-${availability}${compact ? " is-compact" : ""}`} {...fieldProps}>
      <span className="visually-hidden">Availability: </span>
      {label}
    </span>
  );
}

export function RumoredStatusBadge({ compact = false }) {
  return (
    <span className={`product-status-label rumored-product${compact ? " is-compact" : ""}`}>
      <span className="product-status-dot" aria-hidden="true" />
      <span>Rumored</span>
    </span>
  );
}
