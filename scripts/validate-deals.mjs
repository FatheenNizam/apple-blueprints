#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AFFILIATES_PATH,
  CATALOG_SNAPSHOT_PATH,
  DEALS_PATH,
  PRICE_HISTORY_PATH,
  RETAILERS_PATH,
  catalogProductsFromSnapshot,
  readJson,
  validateDealsData,
} from "./deals-lib.mjs";

export async function validateDealsFiles({
  dealsPath = DEALS_PATH,
  retailersPath = RETAILERS_PATH,
  affiliatesPath = AFFILIATES_PATH,
  priceHistoryPath = PRICE_HISTORY_PATH,
  catalogPath = CATALOG_SNAPSHOT_PATH,
} = {}) {
  const [dealsFile, retailersFile, affiliatesFile, priceHistoryFile, catalog] = await Promise.all([
    readJson(dealsPath),
    readJson(retailersPath),
    readJson(affiliatesPath),
    readJson(priceHistoryPath),
    readJson(catalogPath),
  ]);

  return validateDealsData({
    dealsFile,
    retailersFile,
    affiliatesFile,
    priceHistoryFile,
    catalogProducts: catalogProductsFromSnapshot(catalog),
  });
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const result = await validateDealsFiles();
  if (!result.ok) {
    for (const error of result.errors) {
      console.error(error);
    }
    process.exit(1);
  }
  console.log("Deal data validation passed.");
}
