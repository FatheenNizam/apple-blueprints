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
