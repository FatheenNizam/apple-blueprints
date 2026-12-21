import { daysBetween, formatCatalogDate, getProductDateValue, parseCatalogDate } from "./releaseCycle.js";
import { getGenerationDistance } from "./generationLineage.js";

export function formatReleaseGap(leftProduct, rightProduct) {
  const leftMs = parseCatalogDate(getProductDateValue(leftProduct));
  const rightMs = parseCatalogDate(getProductDateValue(rightProduct));
  if (leftMs == null || rightMs == null) {
    return "";
  }

  const days = daysBetween(leftMs, rightMs);
  if (days == null) {
    return "";
  }
  if (days === 0) {
    return "Released the same day";
  }

  const absoluteDays = Math.abs(days);
  const newer = days > 0;
  let amount;

  if (absoluteDays < 14) {
    amount = absoluteDays === 1 ? "1 day" : `${absoluteDays} days`;
  } else if (absoluteDays < 60) {
    const weeks = Math.max(2, Math.round(absoluteDays / 7));
    amount = weeks === 1 ? "1 week" : `${weeks} weeks`;
  } else if (absoluteDays < 730) {
    const months = Math.max(2, Math.round(absoluteDays / 30.44));
    amount = months === 1 ? "1 month" : `${months} months`;
  } else {
    const years = Math.max(2, Math.round(absoluteDays / 365.25));
    amount = years === 1 ? "1 year" : `${years} years`;
  }

  return newer ? `${amount} newer` : `${amount} older`;
}

export function formatCompareApart(leftProduct, rightProduct) {
  const leftMs = parseCatalogDate(getProductDateValue(leftProduct));
  const rightMs = parseCatalogDate(getProductDateValue(rightProduct));
  if (leftMs == null || rightMs == null) {
    return "";
  }

  const leftYear = new Date(leftMs).getUTCFullYear();
  const rightYear = new Date(rightMs).getUTCFullYear();
  if (leftYear === rightYear) {
    return "Same year";
  }

  const days = Math.abs(daysBetween(leftMs, rightMs) ?? 0);
  if (days < 60) {
    const weeks = Math.max(1, Math.round(days / 7));
    return weeks === 1 ? "1 week apart" : `${weeks} weeks apart`;
  }
  if (days < 730) {
    const months = Math.max(1, Math.round(days / 30.44));
    return months === 1 ? "1 month apart" : `${months} months apart`;
  }

  const years = Math.max(1, Math.round(days / 365.25));
  return years === 1 ? "1 year apart" : `${years} years apart`;
}

export function formatCompareLead(currentProduct, comparedProduct) {
  const newerSide = getNewerCompareSide(currentProduct, comparedProduct);
  const currentIsNewer = newerSide === "left";
  const newerProduct = currentIsNewer ? currentProduct : comparedProduct;
  const olderProduct = currentIsNewer ? comparedProduct : currentProduct;
  const newerName = newerProduct?.fields?.productName;
  const olderName = olderProduct?.fields?.productName;
  if (!newerName || !olderName) {
    return "";
  }

  const newerYear = getProductYearSafe(newerProduct);
  const olderYear = getProductYearSafe(olderProduct);
  const gap = formatReleaseGap(olderProduct, newerProduct);
  if (!gap || gap === "Released the same day" || (newerYear && olderYear && newerYear === olderYear)) {
    return `How ${newerName} differs from ${olderName}`;
  }

  return currentIsNewer ? `What's new in ${newerName} (${gap})` : `What ${newerName} adds (${gap})`;
}

export function formatCompareTiming(currentProduct, comparedProduct) {
  const comparedName = comparedProduct?.fields?.productName;
  if (!comparedName) {
    return "";
  }

  const currentYear = getProductYearSafe(currentProduct);
  const comparedYear = getProductYearSafe(comparedProduct);
  if (currentYear && comparedYear && currentYear === comparedYear) {
    return `Released the same year as ${comparedName}.`;
  }

  const gap = formatReleaseGap(comparedProduct, currentProduct);
  if (!gap) {
    return "";
  }
  if (gap === "Released the same day") {
    return `Released the same day as ${comparedName}.`;
  }

  return `${gap} than ${comparedName}.`;
}

function getProductYearSafe(product) {
  const value = getProductDateValue(product);
  const ms = parseCatalogDate(value);
  if (ms == null) {
    return "";
  }
  return String(new Date(ms).getUTCFullYear());
}

export function getNewerCompareSide(leftProduct, rightProduct) {
  const leftDate = getProductDateValue(leftProduct) || "";
  const rightDate = getProductDateValue(rightProduct) || "";
  if (!leftDate && !rightDate) {
    return "left";
  }
  return rightDate > leftDate ? "right" : "left";
}

export function formatGenerationGap(leftProduct, rightProduct, products) {
  const newerSide = getNewerCompareSide(leftProduct, rightProduct);
  const newer = newerSide === "right" ? rightProduct : leftProduct;
  const older = newerSide === "right" ? leftProduct : rightProduct;
  const distance = getGenerationDistance(leftProduct, rightProduct, products);
  const timeGap = formatReleaseGap(older, newer);
  if (distance == null && !timeGap) {
    return "";
  }

  const generationLabel =
    distance == null ? "" : distance === 1 ? "1 generation apart" : `${distance} generations apart`;
  return [generationLabel, timeGap].filter(Boolean).join(" · ");
}

export function getProductReleaseDateLabel(product) {
  const value = getProductDateValue(product);
  return value ? formatCatalogDate(value) : "Date to be announced";
}

export function getProductImageUrl(product) {
  const url = product?.fields?.images?.[0]?.fields?.file?.url;
  if (!url) {
    return null;
  }

  return url.startsWith("//") ? `https:${url}` : url;
}
