import { getEffectiveProductLine } from "./productLineHierarchy.js";
import { getAvailability, getAvailabilityLabel, getProductPriceDisplay } from "./productPricing.js";
import { getProductAvailabilityDisplayLabel } from "./productModal.js";
import { getProductReleaseCycle } from "./releaseCycle.js";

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
    return new Intl.DateTimeFormat("en-US", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  }

  return new Intl.DateTimeFormat("en-US", {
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
      value: formatCatalogDate(fields.releasedDate),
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
    { label: "Launch price", value: pricing?.launchFactsValue || "" },
    { label: "Carrier activation", value: pricing?.carrierNote || "" },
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

  return `${url}?fm=webp&h=360 1x, ${url}?fm=webp&h=720 2x, ${url}?fm=webp&h=1080 3x`;
}
