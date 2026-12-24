let snapshotPromise;

export function resetCatalogSnapshotMemo() {
  snapshotPromise = undefined;
}

async function loadBundledSnapshot() {
  const bundled = await import("./generated/catalog-data.json");
  return bundled.default;
}

async function loadCatalogSnapshotUncached() {
  if (typeof fetch === "function") {
    try {
      // Use the request index.html already started; a response can only be read once.
      const early = globalThis.__catalogRequest;
      globalThis.__catalogRequest = undefined;
      const response = (await early) || (await fetch("/catalog-data.json"));
      if (response.ok) {
        const data = await response.json();
        if (data?.products?.items) {
          return data;
        }
      }
    } catch {
      // Fall back to the snapshot bundled at build time.
    }
  }

  return loadBundledSnapshot();
}

export async function loadCatalogSnapshot() {
  if (!snapshotPromise) {
    snapshotPromise = loadCatalogSnapshotUncached();
  }

  return snapshotPromise;
}
