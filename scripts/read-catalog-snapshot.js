import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DEFAULT_SNAPSHOT_PATH = resolve(ROOT, "src/generated/catalog-data.json");

export async function readCatalogSnapshot(snapshotPath = DEFAULT_SNAPSHOT_PATH) {
  const raw = await readFile(snapshotPath, "utf8");
  return JSON.parse(raw);
}

export function getSnapshotProducts(snapshot) {
  return snapshot?.products?.items ?? [];
}
