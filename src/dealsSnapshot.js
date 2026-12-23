import { withAmazonDeals } from "./amazonFeed";
import amazon from "./data/amazon.json";

let snapshotPromise;

export function resetDealsSnapshotMemo() {
  snapshotPromise = undefined;
}

async function loadBundledSnapshot() {
  const bundled = await import("./generated/deals-data.json");
  return bundled.default;
}

async function loadDealsSnapshotUncached() {
  if (typeof fetch === "function") {
    try {
      const response = await fetch("/deals-data.json");
      if (response.ok) {
        const data = await response.json();
        if (Array.isArray(data?.deals)) {
          return data;
        }
      }
    } catch {
      // Fall back to the snapshot bundled at build time.
    }
  }

  return loadBundledSnapshot();
}

export async function loadDealsSnapshot() {
  if (!snapshotPromise) {
    snapshotPromise = loadDealsSnapshotUncached().then((snapshot) => withAmazonDeals(snapshot, amazon.feedUrl));
  }

  return snapshotPromise;
}
