import assert from "node:assert/strict";
import test from "node:test";
import {
  formatCompareApart,
  formatCompareLead,
  formatCompareTiming,
  formatReleaseGap,
  getNewerCompareSide,
} from "../src/compareState.js";
import { buildCompareTable, buildQuantityDelta, getVisibleCompareRows } from "../src/compareTable.js";
import {
  canCompareProduct,
  getDefaultCompareTarget,
  getGenerationNeighbors,
  getInlineCompareSelection,
  getInlineCompareTargets,
} from "../src/generationLineage.js";
import {
  buildBuyerTakeaways,
  buildCompareDiff,
  categorizeFeature,
  isBaselineFeature,
  shortenBuyerPhrase,
  shortenChipPhrase,
} from "../src/compareDiff.js";

function createProduct({ name, productLine, status = "released", releasedDate, slug, features }) {
  return {
    sys: { id: slug ?? name },
    fields: {
      productName: name,
      productLine,
      status,
      releasedDate,
      slug: slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      features,
    },
  };
}

const catalog = [
  createProduct({
    name: "iPhone 16 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2024-09-20T00:00:00Z",
    features: ["A18 Pro chip", "Improved battery life", "Wi-Fi 7 support"],
  }),
  createProduct({
    name: "iPhone 17 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2025-09-19T00:00:00Z",
    features: [
      "A19 Pro chip",
      "Vapor chamber cooling system",
      "Improved battery life",
      "Wi-Fi 7 support",
      "48MP telephoto camera",
      "Thinner display bezels",
      "Redesigned aluminum-and-glass body",
    ],
  }),
  createProduct({
    name: "iPhone 18 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2026-09-18T00:00:00Z",
    features: [
      "A20 Pro chip",
      "Next-generation vapor chamber cooling for highest sustained performance",
      "48MP Fusion Main camera with variable aperture",
      "Smaller Dynamic Island",
      "Improved battery life",
      "iOS 27 with Apple Intelligence and Siri AI",
    ],
  }),
  createProduct({
    name: "iPhone 20 Pro",
    productLine: "iPhone Pro",
    status: "rumored",
    releasedDate: "2027-09-15T00:00:00Z",
    features: ["A21 Pro chip"],
  }),
  createProduct({ name: "iPhone 18 Pro Max", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
  createProduct({ name: "MacBook Neo", productLine: "MacBook Neo", releasedDate: "2026-03-11T00:00:00Z" }),
  createProduct({
    name: "MacBook Air 13-inch (M5)",
    productLine: "MacBook Air",
    releasedDate: "2026-03-11T00:00:00Z",
    features: ["M5 chip", "Wi-Fi 7 support", "Enhanced battery efficiency"],
  }),
  createProduct({
    name: "MacBook Air 13-inch (M6)",
    productLine: "MacBook Air",
    status: "rumored",
    releasedDate: "2027-03-10T00:00:00Z",
    features: [
      "M6 chip",
      "Faster CPU, GPU, and on-device AI performance",
      "Fanless ultra-thin 13-inch laptop design",
      "Expected February or March 2027 launch window",
    ],
  }),
];

test("inline compare auto-selects the previous generation and falls forward for the oldest model", () => {
  assert.equal(getDefaultCompareTarget(catalog[2], catalog).fields.productName, "iPhone 17 Pro");
  assert.equal(getDefaultCompareTarget(catalog[0], catalog).fields.productName, "iPhone 17 Pro");
  assert.equal(getInlineCompareSelection(catalog[2], catalog).selected.fields.slug, "iphone-17-pro");
});

test("inline compare can switch to another same-line generation in place", () => {
  const switched = getInlineCompareSelection(catalog[2], catalog, "iphone-20-pro");
  assert.equal(switched.selected.fields.productName, "iPhone 20 Pro");
  assert.deepEqual(
    getInlineCompareTargets(catalog[2], catalog).map((product) => product.fields.slug),
    ["iphone-20-pro", "iphone-17-pro", "iphone-16-pro"],
  );
  assert.equal(
    getInlineCompareTargets(catalog[2], catalog).some((product) => product.fields.slug === "iphone-18-pro-max"),
    false,
  );
});

test("standalone products hide inline compare and generation stepping stays on the same line", () => {
  assert.equal(canCompareProduct(catalog[5], catalog), false);
  assert.equal(getInlineCompareSelection(catalog[5], catalog).selected, null);
  assert.equal(getGenerationNeighbors(catalog[2], catalog).previous.fields.productName, "iPhone 17 Pro");
  assert.equal(getGenerationNeighbors(catalog[2], catalog).next.fields.productName, "iPhone 20 Pro");
  assert.equal(getGenerationNeighbors(catalog[4], catalog).previous?.fields.productName ?? null, null);
});

test("feature diffs categorize customer-facing upgrades and keep shared bullets out of unique rows", () => {
  assert.equal(categorizeFeature("A20 Pro chip"), "chip");
  assert.equal(categorizeFeature("48MP Fusion Main camera with variable aperture"), "camera");
  assert.equal(categorizeFeature("Smaller Dynamic Island"), "display");
  assert.equal(categorizeFeature("Improved battery life"), "battery");

  const diff = buildCompareDiff(catalog[2], catalog[1], { newerSide: "left" });
  const battery = diff.categories.find((category) => category.id === "battery");
  assert.deepEqual(battery.shared, ["Improved battery life"]);
  assert.equal(battery.leftOnly.length, 0);
  const chip = diff.categories.find((category) => category.id === "chip");
  assert.equal(chip.leftOnly.includes("A20 Pro chip"), true);
  assert.equal(getNewerCompareSide(catalog[2], catalog[1]), "left");
  assert.equal(formatReleaseGap(catalog[1], catalog[2]), "12 months newer");
});

test("buyer takeaways stay capped, prioritized, and free of empty placeholders", () => {
  assert.equal(shortenBuyerPhrase("48MP Fusion Main camera with variable aperture"), "48MP Fusion Main camera");

  const newerRows = buildBuyerTakeaways(catalog[2], catalog[1]);
  assert.equal(newerRows.length <= 4, true);
  assert.deepEqual(
    newerRows.map((row) => row.id),
    ["chip", "display", "camera"],
  );
  assert.equal(newerRows[0].takeaway, "A20 Pro chip (up from A19 Pro)");
  assert.equal(newerRows[1].takeaway, "Smaller Dynamic Island");
  assert.equal(newerRows[2].takeaway, "48MP Fusion Main camera");
  assert.equal(newerRows.some((row) => row.takeaway.includes("→") || row.takeaway.includes("—") || row.takeaway === ""), false);

  const olderRows = buildBuyerTakeaways(catalog[0], catalog[1]);
  assert.equal(olderRows.length <= 4, true);
  assert.equal(olderRows[0].takeaway, "A19 Pro chip (up from A18 Pro)");
  assert.equal(olderRows.some((row) => row.takeaway.includes("48MP telephoto camera")), true);
});

test("compare timing is a plain sentence and baseline traits never appear as New upgrades", () => {
  assert.equal(shortenChipPhrase("M5 chip"), "M5");
  assert.equal(isBaselineFeature("Fanless ultra-thin 13-inch laptop design"), true);
  assert.equal(
    formatCompareTiming(catalog[2], catalog[1]),
    "12 months newer than iPhone 17 Pro.",
  );
  assert.equal(formatCompareLead(catalog[2], catalog[1]), "What's new in iPhone 18 Pro (12 months newer)");
  assert.equal(formatCompareLead(catalog[1], catalog[2]), "What iPhone 18 Pro adds (12 months newer)");

  const macRows = buildBuyerTakeaways(catalog[7], catalog[6]);
  assert.deepEqual(
    macRows.map((row) => row.takeaway),
    ["M6 chip (up from M5)"],
  );
  assert.equal(macRows.some((row) => /fanless|launch window/i.test(row.takeaway)), false);
});

test("compare table matches verified specs and only computes comparable deltas", () => {
  assert.equal(formatCompareApart(catalog[2], catalog[1]), "12 months apart");
  assert.deepEqual(buildQuantityDelta("8 hr", "6 hr"), { text: "+2 hr", tone: "up" });
  assert.deepEqual(buildQuantityDelta("6 hr", "12 hr"), { text: "-6 hr", tone: "down" });
  assert.equal(buildQuantityDelta("48MP Fusion Main camera", "48MP telephoto camera"), null);
  assert.equal(buildQuantityDelta("120Hz refresh rate", "A18 chip"), null);

  const rows = buildCompareTable(catalog[2], catalog[1]);
  const chip = rows.find((row) => row.label === "Chip");
  const cameraMain = rows.find((row) => row.label === "Main camera");
  const telephoto = rows.find((row) => row.label === "Telephoto camera");
  assert.equal(chip.currentValue, "A20 Pro chip");
  assert.equal(chip.selectedValue, "A19 Pro chip");
  assert.equal(cameraMain.currentValue.includes("Fusion Main"), true);
  assert.equal(telephoto.selectedValue, "48MP telephoto camera");
  assert.equal(telephoto.currentValue, "—");
  assert.equal(getVisibleCompareRows(rows, true).every((row) => row.differs), true);
  assert.equal(getVisibleCompareRows(rows, false).length >= getVisibleCompareRows(rows, true).length, true);
});
