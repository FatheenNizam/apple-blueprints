import { PRODUCT_LINE_GROUPS, getEffectiveProductLine, getProductLineGroup } from "./productLineHierarchy.js";
import { getAvailability, getStartingPrice } from "./productPricing.js";
import { productLinePriority } from "./productLinePriority.js";
import { getProductDateValue, parseCatalogDate } from "./releaseCycle.js";
import { imageVariant } from "./imageUrl.js";

export const EXPLORE_HEADING = "Explore";
export const EXPLORE_INTRO = "Browse Apple products by category, budget, or what's coming next.";
export const ALL_CATEGORIES_LABEL = "All categories";

export const BUDGET_TIERS = [
  { id: "under-300", label: "Under $300", min: 1, max: 299 },
  { id: "300-699", label: "$300 to $699", min: 300, max: 699 },
  { id: "700-1199", label: "$700 to $1,199", min: 700, max: 1199 },
  { id: "1200-up", label: "$1,200 and up", min: 1200, max: Number.POSITIVE_INFINITY },
];

const PRIORITY_INDEX = new Map(productLinePriority.map((line, index) => [line, index]));

export function getExploreCategoryGroups() {
  return PRODUCT_LINE_GROUPS.map((group) => ({ ...group }));
}

export function getProductCategoryId(product) {
  return getProductLineGroup(getEffectiveProductLine(product))?.id ?? null;
}

export function isCurrentProduct(product) {
  return getAvailability(product) === "current";
}

export function isComingSoonProduct(product) {
  const status = product?.fields?.status;
  return status === "rumored" || status === "announced";
}

export function productMatchesCategory(product, categoryId) {
  if (!categoryId) {
    return true;
  }

  return getProductCategoryId(product) === categoryId;
}

function compareByLineThenName(left, right) {
  const leftLine = getEffectiveProductLine(left);
  const rightLine = getEffectiveProductLine(right);
  const leftPriority = PRIORITY_INDEX.get(leftLine) ?? Number.MAX_SAFE_INTEGER;
  const rightPriority = PRIORITY_INDEX.get(rightLine) ?? Number.MAX_SAFE_INTEGER;
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  return String(left?.fields?.productName || "").localeCompare(String(right?.fields?.productName || ""));
}

function compareComingSoon(left, right) {
  const leftDate = parseCatalogDate(getProductDateValue(left)) ?? Number.MAX_SAFE_INTEGER;
  const rightDate = parseCatalogDate(getProductDateValue(right)) ?? Number.MAX_SAFE_INTEGER;
  if (leftDate !== rightDate) {
    return leftDate - rightDate;
  }

  return compareByLineThenName(left, right);
}

function compareByPriceThenName(left, right) {
  const leftPrice = getStartingPrice(left) ?? Number.MAX_SAFE_INTEGER;
  const rightPrice = getStartingPrice(right) ?? Number.MAX_SAFE_INTEGER;
  if (leftPrice !== rightPrice) {
    return leftPrice - rightPrice;
  }

  return compareByLineThenName(left, right);
}

export function getCurrentExploreProducts(products = [], categoryId = null) {
  return (products ?? [])
    .filter((product) => isCurrentProduct(product) && productMatchesCategory(product, categoryId))
    .sort(compareByLineThenName);
}

export function getComingSoonExploreProducts(products = [], categoryId = null) {
  return (products ?? [])
    .filter((product) => isComingSoonProduct(product) && productMatchesCategory(product, categoryId))
    .sort(compareComingSoon);
}

export function getExploreCategoryCounts(products = []) {
  const counts = Object.fromEntries(PRODUCT_LINE_GROUPS.map((group) => [group.id, 0]));

  (products ?? []).forEach((product) => {
    if (!isCurrentProduct(product)) {
      return;
    }

    const categoryId = getProductCategoryId(product);
    if (categoryId && counts[categoryId] != null) {
      counts[categoryId] += 1;
    }
  });

  return counts;
}

export function formatCurrentModelCount(count) {
  const safeCount = Number.isInteger(count) && count > 0 ? count : 0;
  return safeCount === 1 ? "1 current model" : `${safeCount} current models`;
}

export function getBudgetTier(tierId) {
  return BUDGET_TIERS.find((tier) => tier.id === tierId) ?? BUDGET_TIERS[0];
}

export function productMatchesBudgetTier(product, tierId) {
  const price = getStartingPrice(product);
  if (price == null) {
    return false;
  }

  const tier = getBudgetTier(tierId);
  return price >= tier.min && price <= tier.max;
}

export function getBudgetExploreProducts(products = [], { categoryId = null, tierId = BUDGET_TIERS[0].id } = {}) {
  return getCurrentExploreProducts(products, categoryId)
    .filter((product) => productMatchesBudgetTier(product, tierId))
    .sort(compareByPriceThenName);
}

export function getExploreImageSrc(url, width = 360) {
  if (!url) {
    return "";
  }

  return imageVariant(url, { w: width });
}

export function getExploreImageSrcSet(url) {
  if (!url) {
    return "";
  }

  return `${getExploreImageSrc(url, 240)} 1x, ${getExploreImageSrc(url, 480)} 2x`;
}

export function groupExploreProductsByCategory(products = []) {
  const grouped = new Map(PRODUCT_LINE_GROUPS.map((group) => [group.id, []]));

  (products ?? []).forEach((product) => {
    const categoryId = getProductCategoryId(product);
    if (categoryId && grouped.has(categoryId)) {
      grouped.get(categoryId).push(product);
    }
  });

  return PRODUCT_LINE_GROUPS.map((group) => ({
    ...group,
    products: grouped.get(group.id) ?? [],
  })).filter((group) => group.products.length > 0);
}
