import { getEffectiveProductLine, getProductLineGroup } from "./productLineHierarchy.js";
import { getAvailability } from "./productPricing.js";
import { getProductDateValue, parseCatalogDate } from "./releaseCycle.js";

export const RELATED_PRODUCT_LIMIT = 4;

function getCategoryKey(product) {
  const line = getEffectiveProductLine(product);
  return getProductLineGroup(line)?.id ?? line ?? "";
}

function relatedRank(product) {
  const availability = getAvailability(product);
  if (availability === "current") {
    return 0;
  }
  if (product?.fields?.status === "rumored" || product?.fields?.status === "announced") {
    return 1;
  }
  return 2;
}

function compareRelatedProducts(left, right) {
  const rankDelta = relatedRank(left) - relatedRank(right);
  if (rankDelta !== 0) {
    return rankDelta;
  }

  const leftDate = parseCatalogDate(getProductDateValue(left)) ?? 0;
  const rightDate = parseCatalogDate(getProductDateValue(right)) ?? 0;
  if (leftDate !== rightDate) {
    return rightDate - leftDate;
  }

  return String(left?.fields?.productName || "").localeCompare(String(right?.fields?.productName || ""));
}

export function getRelatedProducts(product, catalogProducts = [], limit = RELATED_PRODUCT_LIMIT) {
  const currentSlug = product?.fields?.slug;
  const categoryKey = getCategoryKey(product);
  if (!currentSlug || !categoryKey) {
    return [];
  }

  return (catalogProducts ?? [])
    .filter((item) => item?.fields?.slug && item.fields.slug !== currentSlug && getCategoryKey(item) === categoryKey)
    .sort(compareRelatedProducts)
    .slice(0, Math.max(0, limit));
}
