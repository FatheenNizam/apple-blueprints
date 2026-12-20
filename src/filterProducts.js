import { productLinePriority } from "./productLinePriority";
import { statusLabels } from "./statusLabels";

export const ALL_FILTER = "all";

export const STATUS_FILTERS = [
  { id: ALL_FILTER, label: "All" },
  { id: "rumored", label: "Rumored" },
  { id: "announced", label: "Announced" },
  { id: "released", label: "Released" },
];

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
    fields.productLine,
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
  return tokens.every((token) => haystack.includes(token));
}

export function productMatchesFilters(product, { query, productLine, status }) {
  if (productLine !== ALL_FILTER && product?.fields?.productLine !== productLine) {
    return false;
  }

  if (status !== ALL_FILTER && product?.fields?.status !== status) {
    return false;
  }

  return productMatchesQuery(product, query);
}

export function getCatalogProductLines(products) {
  const presentLines = new Set((products ?? []).map((product) => product?.fields?.productLine).filter(Boolean));

  const orderedLines = productLinePriority.filter((line) => presentLines.has(line));
  const remainingLines = [...presentLines]
    .filter((line) => !productLinePriority.includes(line))
    .sort((a, b) => a.localeCompare(b));

  return [...orderedLines, ...remainingLines];
}

export function filterTimeline(productsByYear, unknownProducts, filters) {
  const filteredYears = (productsByYear ?? [])
    .map((year) => ({
      ...year,
      months: year.months
        .map((month) => ({
          ...month,
          products: month.products.filter((product) => productMatchesFilters(product, filters)),
        }))
        .filter((month) => month.products.length > 0),
    }))
    .filter((year) => year.months.length > 0);

  const filteredUnknownProducts = (unknownProducts ?? []).filter((product) => productMatchesFilters(product, filters));

  const resultCount =
    filteredYears.reduce(
      (yearTotal, year) => yearTotal + year.months.reduce((monthTotal, month) => monthTotal + month.products.length, 0),
      0,
    ) + filteredUnknownProducts.length;

  return { filteredYears, filteredUnknownProducts, resultCount };
}

export function hasActiveFilters({ query, productLine, status }) {
  return Boolean(query.trim()) || productLine !== ALL_FILTER || status !== ALL_FILTER;
}
