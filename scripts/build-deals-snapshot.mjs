#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  AFFILIATES_PATH,
  DEALS_PATH,
  GENERATED_DEALS_PATH,
  PRICE_HISTORY_PATH,
  PUBLIC_DEALS_PATH,
  RETAILERS_PATH,
  readJson,
} from "./deals-lib.mjs";

export async function buildDealsSnapshot({
  dealsPath = DEALS_PATH,
  retailersPath = RETAILERS_PATH,
  affiliatesPath = AFFILIATES_PATH,
  priceHistoryPath = PRICE_HISTORY_PATH,
  generatedPath = GENERATED_DEALS_PATH,
  publicPath = PUBLIC_DEALS_PATH,
} = {}) {
  const [dealsFile, retailersFile, affiliatesFile, priceHistoryFile] = await Promise.all([
    readJson(dealsPath),
    readJson(retailersPath),
    readJson(affiliatesPath),
    readJson(priceHistoryPath),
  ]);

  const snapshot = {
    generatedAt: dealsFile.generatedAt,
    schemaVersion: 1,
    defaultRegion: dealsFile.defaultRegion || "US",
    defaultCurrency: dealsFile.defaultCurrency || "USD",
    supportedRegions: dealsFile.supportedRegions ?? [],
    retailers: retailersFile.retailers ?? [],
    affiliates: affiliatesFile,
    deals: dealsFile.deals ?? [],
    priceHistory: priceHistoryFile,
  };

  const json = `${JSON.stringify(snapshot, null, 2)}\n`;
  await mkdir(dirname(generatedPath), { recursive: true });
  await mkdir(dirname(publicPath), { recursive: true });
  await writeFile(generatedPath, json, "utf8");
  await writeFile(publicPath, json, "utf8");
  return snapshot;
}

const isDirectRun = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  const snapshot = await buildDealsSnapshot();
  console.log(`Deals snapshot wrote ${snapshot.deals.filter((deal) => deal.status === "active").length} active deals.`);
}
