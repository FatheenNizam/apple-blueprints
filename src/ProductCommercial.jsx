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

  const fieldProps =
    entryId && resolvedTone !== "latest" && resolvedTone !== "older-gen"
      ? ContentfulLivePreview.getProps({ entryId, fieldId: "availability" })
      : undefined;

  return (
    <span className={`product-availability-badge is-${resolvedTone}`} title={resolvedLabel} {...fieldProps}>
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
