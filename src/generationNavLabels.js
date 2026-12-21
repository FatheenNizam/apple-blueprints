import { getProductYear } from "./generationLineage.js";

export function getGenerationNavAccessibleName(direction, product) {
  const name = product?.fields?.productName ?? "";
  const year = getProductYear(product);
  const prefix = direction === "next" ? "Next model" : "Previous model";
  return year ? `${prefix}: ${name} (${year})` : `${prefix}: ${name}`;
}
