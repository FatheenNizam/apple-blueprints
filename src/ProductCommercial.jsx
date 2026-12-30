import React from "react";
import { formatStartingPrice, getAvailabilityLabel, getProductPriceDisplay } from "./productPricing";
import { PriceText } from "./PriceText.jsx";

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

  return (
    <span className={className}>
      <PriceText>{label}</PriceText>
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
          <PriceText>{note}</PriceText>
        </p>
      ))}
    </div>
  );
}

export function ProductAvailabilityBadge({
  availability,
  label,
  tone,
  entryId,
  showDot = false,
  prefix = "Availability: ",
}) {
  const resolvedLabel = label || getAvailabilityLabel(availability);
  const resolvedTone = tone || availability;
  if (!resolvedLabel) {
    return null;
  }

  return (
    <span className={`product-availability-badge is-${resolvedTone}`} title={resolvedLabel}>
      {showDot && <span className="product-status-dot" aria-hidden="true" />}
      {prefix ? <span className="visually-hidden">{prefix}</span> : null}
      {resolvedLabel}
    </span>
  );
}

export function ProductAvailabilityPills({ pills, entryId, label }) {
  if (!pills?.length) {
    return null;
  }

  return (
    <span className="product-availability-pills" aria-label={label || undefined}>
      {pills.map((pill) => (
        <ProductAvailabilityBadge
          key={`${pill.field}-${pill.tone}`}
          label={pill.label}
          tone={pill.tone}
          entryId={entryId}
          showDot={pill.dot}
          prefix={pill.prefix}
        />
      ))}
    </span>
  );
}
