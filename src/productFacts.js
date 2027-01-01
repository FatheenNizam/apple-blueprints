import { getEffectiveProductLine } from "./productLineHierarchy.js";
import { getAvailability, getAvailabilityLabel, getProductPriceDisplay } from "./productPricing.js";
import { formatProductHeroDate, getProductAvailabilityDisplayLabel } from "./productModal.js";
import { getProductReleaseCycle } from "./releaseCycle.js";
import { imageVariant } from "./imageUrl.js";
import { dateFormatter } from "./dateFormat.js";

export function formatCatalogDate(value) {
  if (!value) {
    return "";
  }

  const day = String(value).split("T")[0];
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month) {
    return "";
  }

  if (!date) {
    return dateFormatter({
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  }

  return dateFormatter({
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, date)));
}

export function formatProductSpec(product) {
  const spec = product?.fields?.spec;
  if (!Array.isArray(spec) || spec.length === 0) {
    return "";
  }

  return spec.filter(Boolean).join(", ");
}

export function getProductDateRows(product) {
  const fields = product?.fields ?? {};
  return [
    { label: "Rumored", value: formatCatalogDate(fields.rumoredDate) },
    { label: "Announced", value: formatCatalogDate(fields.announcedDate) },
    {
      label: fields.status === "rumored" ? "Expected" : "Released",
      // Rumors name a season or month, never the day stored for sorting.
      value: fields.status === "rumored" && fields.releasedDate ? formatProductHeroDate(product) : formatCatalogDate(fields.releasedDate),
    },
  ].filter((row) => row.value);
}

export function getAtAGlanceRows(product, catalogProducts, now = new Date()) {
  const fields = product?.fields ?? {};
  const isRumored = fields.status === "rumored";
  const productLine = getEffectiveProductLine(product);
  const spec = formatProductSpec(product);
  const generation = Number.isInteger(fields.generation) ? String(fields.generation) : "";
  const pricing = isRumored ? null : getProductPriceDisplay(product);
  const cycle = catalogProducts ? getProductReleaseCycle(product, catalogProducts, now) : null;
  const availability = isRumored
    ? ""
    : catalogProducts
      ? getProductAvailabilityDisplayLabel(product, cycle)
      : getAvailabilityLabel(getAvailability(product));

  return [
    { label: "Product line", value: productLine },
    { label: "Chip", value: spec },
    { label: "Generation", value: generation },
    { label: pricing?.factsLabel || "Starting price", value: pricing?.factsValue || "" },
    { label: "Availability", value: availability },
  ].filter((row) => row.value);
}

export function getProductImageUrl(product) {
  const url = product?.fields?.images?.[0]?.fields?.file?.url;
  if (!url) {
    return "";
  }

  if (url.startsWith("//")) {
    return `https:${url}`;
  }

  return url;
}

export function getProductImageSrcSet(url) {
  if (!url) {
    return "";
  }

  return [360, 720, 1080].map((h, i) => `${imageVariant(url, { h })} ${i + 1}x`).join(", ");
}
