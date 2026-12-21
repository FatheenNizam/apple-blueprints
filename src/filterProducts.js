import { productLinePriority } from "./productLinePriority.js";
import { statusLabels } from "./statusLabels.js";
import { availabilityFilterLabels, AVAILABILITY_OPTIONS, getAvailability } from "./productPricing.js";
import { getFuzzySearchWords, tokenMatchesHaystack } from "./fuzzySearch.js";
import {
  getCatalogProductLineGroups,
  getEffectiveProductLine,
  getProductLineFilterChips,
} from "./productLineHierarchy.js";

export const DEFAULT_SORT = "newest";

export const STATUS_OPTIONS = [
  { id: "rumored", label: "Rumored" },
  { id: "announced", label: "Announced" },
  { id: "released", label: "Released" },
];

export { AVAILABILITY_OPTIONS };

export const SORT_OPTIONS = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
];

export const FILTER_PRESETS = [
  {
    id: "upcoming",
    label: "Upcoming",
    description: "Rumored and announced products",
    filters: { statuses: ["rumored", "announced"], productLines: [], years: [] },
  },
  {
    id: "released-this-year",
    label: "Released this year",
    description: "Products released in the current year",
    filters: { statuses: ["released"], productLines: [], years: [String(new Date().getFullYear())] },
  },
  {
    id: "rumored-only",
    label: "Rumored only",
    description: "Unconfirmed upcoming products",
    filters: { statuses: ["rumored"], productLines: [], years: [] },
  },
];

export function createDefaultFilters() {
  return {
    query: "",
    statuses: [],
    availabilities: [],
    productLines: [],
    years: [],
    sortOrder: DEFAULT_SORT,
  };
}

export function getProductReleaseYear(product) {
  const releasedDate = product?.fields?.releasedDate;
  if (!releasedDate) {
    return "";
  }

  return String(new Date(releasedDate).getUTCFullYear());
}

export function getSearchableText(product) {
  const fields = product?.fields ?? {};
  const status = fields.status ?? "";
  const features = Array.isArray(fields.features) ? fields.features : [];

  return [
    fields.productName,
    fields.description,
    ...features,
    getEffectiveProductLine(product),
    status,
    statusLabels[status],
    getProductReleaseYear(product),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

export function productMatchesQuery(product, query) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);

  if (tokens.length === 0) {
    return true;
  }

  const haystack = getSearchableText(product);
  const fuzzyWords = getFuzzySearchWords(product);
  return tokens.every((token) => tokenMatchesHaystack(token, haystack, fuzzyWords));
}

function matchesSelectedValues(selectedValues, value) {
  return selectedValues.length === 0 || selectedValues.includes(value);
}

export function productMatchesFilters(product, filters, { ignore = [] } = {}) {
  if (
    !ignore.includes("productLines") &&
    !matchesSelectedValues(filters.productLines, getEffectiveProductLine(product))
  ) {
    return false;
  }

  if (!ignore.includes("statuses") && !matchesSelectedValues(filters.statuses, product?.fields?.status)) {
    return false;
  }

  if (
    !ignore.includes("availabilities") &&
    !matchesSelectedValues(filters.availabilities ?? [], getAvailability(product) ?? "")
  ) {
    return false;
  }

  if (!ignore.includes("years") && !matchesSelectedValues(filters.years, getProductReleaseYear(product))) {
    return false;
  }

  if (!ignore.includes("query") && !productMatchesQuery(product, filters.query ?? "")) {
    return false;
  }

  return true;
}

export function getCatalogProductLines(products) {
  const presentLines = new Set((products ?? []).map((product) => getEffectiveProductLine(product)).filter(Boolean));

  const orderedLines = productLinePriority.filter((line) => presentLines.has(line));
  const remainingLines = [...presentLines]
    .filter((line) => !productLinePriority.includes(line))
    .sort((a, b) => a.localeCompare(b));

  return [...orderedLines, ...remainingLines];
}

export function getCatalogYears(products) {
  return [...new Set((products ?? []).map(getProductReleaseYear).filter(Boolean))].sort(
    (a, b) => Number(b) - Number(a),
  );
}

function sortTimeline(filteredYears, sortOrder) {
  if (sortOrder !== "oldest") {
    return filteredYears;
  }

  return [...filteredYears]
    .sort((a, b) => a.yearName - b.yearName)
    .map((year) => ({
      ...year,
      months: [...year.months].sort((a, b) => a.index - b.index),
    }));
}

export function filterTimeline(productsByYear, unknownProducts, filters) {
  const filteredYears = sortTimeline(
    (productsByYear ?? [])
      .map((year) => ({
        ...year,
        months: year.months
          .map((month) => ({
            ...month,
            products: month.products.filter((product) => productMatchesFilters(product, filters)),
          }))
          .filter((month) => month.products.length > 0),
      }))
      .filter((year) => year.months.length > 0),
    filters.sortOrder,
  );

  const filteredUnknownProducts = (unknownProducts ?? []).filter((product) => productMatchesFilters(product, filters));

  const resultCount =
    filteredYears.reduce(
      (yearTotal, year) => yearTotal + year.months.reduce((monthTotal, month) => monthTotal + month.products.length, 0),
      0,
    ) + filteredUnknownProducts.length;

  return { filteredYears, filteredUnknownProducts, resultCount };
}

export function getFacetCounts(products, filters, facet) {
  const counts = {};

  (products ?? []).forEach((product) => {
    if (!productMatchesFilters(product, filters, { ignore: [facet] })) {
      return;
    }

    const value =
      facet === "productLines"
        ? getEffectiveProductLine(product)
        : facet === "statuses"
          ? product?.fields?.status
          : facet === "availabilities"
            ? getAvailability(product)
            : getProductReleaseYear(product);

    if (!value) {
      return;
    }

    counts[value] = (counts[value] ?? 0) + 1;
  });

  return counts;
}

export function toggleFilterValue(values, value) {
  return values.includes(value) ? values.filter((item) => item !== value) : [...values, value];
}

export function arraysEqual(left, right) {
  if (left.length !== right.length) {
    return false;
  }

  const rightSet = new Set(right);
  return left.every((value) => rightSet.has(value));
}

export function getActivePresetId(filters) {
  const matchingPreset = FILTER_PRESETS.find(
    (preset) =>
      arraysEqual(filters.statuses, preset.filters.statuses) &&
      arraysEqual(filters.productLines, preset.filters.productLines) &&
      arraysEqual(filters.years, preset.filters.years) &&
      (filters.availabilities ?? []).length === 0,
  );

  return matchingPreset?.id ?? null;
}

export function getActiveFilterCount(filters, catalogProductLines = []) {
  const productLineChipCount = getProductLineFilterChips(
    filters.productLines,
    getCatalogProductLineGroups(catalogProductLines.length > 0 ? catalogProductLines : filters.productLines),
  ).length;

  return (
    filters.statuses.length +
    (filters.availabilities ?? []).length +
    productLineChipCount +
    filters.years.length +
    (filters.sortOrder !== DEFAULT_SORT ? 1 : 0)
  );
}

export function hasActiveFilters(filters) {
  return Boolean(filters.query.trim()) || getActiveFilterCount(filters) > 0;
}

export function getActiveFilterChips(filters, catalogProductLines = []) {
  const chips = [];

  if (filters.query.trim()) {
    chips.push({ id: "query", type: "query", label: `“${filters.query.trim()}”` });
  }

  filters.statuses.forEach((status) => {
    chips.push({
      id: `status-${status}`,
      type: "statuses",
      value: status,
      label: statusLabels[status] ?? status,
    });
  });

  (filters.availabilities ?? []).forEach((availability) => {
    chips.push({
      id: `availability-${availability}`,
      type: "availabilities",
      value: availability,
      label: availabilityFilterLabels[availability] ?? availability,
    });
  });

  chips.push(
    ...getProductLineFilterChips(
      filters.productLines,
      getCatalogProductLineGroups(catalogProductLines.length > 0 ? catalogProductLines : filters.productLines),
    ),
  );

  filters.years.forEach((year) => {
    chips.push({
      id: `year-${year}`,
      type: "years",
      value: year,
      label: year,
    });
  });

  if (filters.sortOrder !== DEFAULT_SORT) {
    chips.push({
      id: "sort",
      type: "sortOrder",
      label: "Oldest first",
    });
  }

  return chips;
}
