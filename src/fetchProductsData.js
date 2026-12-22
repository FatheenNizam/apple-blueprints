import { loadCatalogSnapshot } from "./catalogSnapshot";

export const fetchProductsData = async () => {
  const snapshot = await loadCatalogSnapshot();
  return snapshot.products;
};
