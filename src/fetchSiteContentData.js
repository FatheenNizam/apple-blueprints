import { loadCatalogSnapshot } from "./catalogSnapshot";

export const fetchSiteContentData = async () => {
  const snapshot = await loadCatalogSnapshot();
  return snapshot.siteContent ?? null;
};
