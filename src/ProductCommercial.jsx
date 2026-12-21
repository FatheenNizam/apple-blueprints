import React from "react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { formatStartingPrice, getAvailabilityLabel, getProductPriceDisplay } from "./productPricing";

export function ProductStartingPrice({
  amount,
  product,
  entryId,
  className = "product-starting-price",
  variant = "detail",
}) {
  const display = product ? getProductPriceDisplay(product) : null;
  const label = display
    ? variant === "compact"
      ? display.compactLabel
      : display.detailLabel
    : formatStartingPrice(amount);
  if (!label) {
    return null;
  }

  const fieldId =
    display?.isDiscontinued && product?.fields?.launchPriceUsd
      ? "launchPriceUsd"
      : product?.fields?.currentPriceUsd
        ? "currentPriceUsd"
        : "startingPrice";
  const fieldProps = entryId ? ContentfulLivePreview.getProps({ entryId, fieldId }) : undefined;

  return (
    <span className={className} {...fieldProps}>
      {label}
    </span>
  );
}

export function ProductPriceNotes({ product }) {
  const notes = getProductPriceDisplay(product).detailNotes;
  if (notes.length === 0) {
    return null;
  }

  return (
    <div className="product-price-notes">
      {notes.map((note) => (
        <p key={note} className="product-price-note">
          {note}
        </p>
      ))}
    </div>
  );
}

export function ProductAvailabilityBadge({ availability, label, tone, entryId, showDot = false }) {
  const resolvedLabel = label || getAvailabilityLabel(availability);
  const resolvedTone = tone || availability;
  if (!resolvedLabel) {
    return null;
  }

  const fieldProps = entryId ? ContentfulLivePreview.getProps({ entryId, fieldId: "availability" }) : undefined;

  return (
    <span className={`product-availability-badge is-${resolvedTone}`} {...fieldProps}>
      {showDot && <span className="product-status-dot" aria-hidden="true" />}
      <span className="visually-hidden">Availability: </span>
      {resolvedLabel}
    </span>
  );
}
