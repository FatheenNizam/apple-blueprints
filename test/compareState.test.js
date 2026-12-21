import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCompareSearch,
  createCompareSession,
  filterCatalogForPicker,
  formatGenerationGap,
  formatReleaseGap,
  getCompareLaunchState,
  getOfficialSource,
  normalizeCompareSelection,
  parseCompareParam,
  readCompareState,
  resolveCompareProducts,
  serializeCompareParam,
  swapComparePair,
  writeCompareSearch,
} from "../src/compareState.js";
import { getGenerationStep } from "../src/generationLineage.js";
import { buildCompareDiff, categorizeFeature } from "../src/compareDiff.js";

function createProduct({ name, productLine, status = "released", releasedDate, slug, sources, description, features }) {
  return {
    sys: { id: slug ?? name },
    fields: {
      productName: name,
      productLine,
      status,
      releasedDate,
      slug: slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
      sources,
      description,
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
    features: ["A19 Pro chip", "Improved battery life", "Wi-Fi 7 support", "48MP telephoto camera"],
  }),
  createProduct({
    name: "iPhone 18 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2026-09-18T00:00:00Z",
    features: [
      "A20 Pro chip",
      "48MP Fusion Main camera with variable aperture",
      "Smaller Dynamic Island",
      "Improved battery life",
      "iOS 27 with Apple Intelligence and Siri AI",
    ],
  }),
  createProduct({ name: "iPhone 18 Pro Max", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
  createProduct({
    name: "MacBook Neo",
    productLine: "MacBook Neo",
    releasedDate: "2026-03-11T00:00:00Z",
    sources: [
      { fields: { title: "The Verge", url: "https://www.theverge.com/macbook-neo" } },
      { fields: { title: "Apple", url: "https://www.apple.com/newsroom/macbook-neo" } },
    ],
  }),
];

test("compare URL params parse, serialize, and clear cleanly", () => {
  assert.deepEqual(parseCompareParam("iphone-18-pro,iphone-17-pro"), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.deepEqual(parseCompareParam("iphone-18-pro"), {
    leftSlug: "iphone-18-pro",
    rightSlug: null,
  });
  assert.equal(parseCompareParam(""), null);
  assert.equal(serializeCompareParam("iphone-18-pro", "iphone-17-pro"), "iphone-18-pro,iphone-17-pro");
  assert.equal(writeCompareSearch("?foo=1", "iphone-18-pro", "iphone-17-pro"), "?foo=1&compare=iphone-18-pro,iphone-17-pro");
  assert.equal(clearCompareSearch("?foo=1&compare=iphone-18-pro,iphone-17-pro"), "?foo=1");
  assert.deepEqual(readCompareState("?compare=iphone-18-pro,iphone-17-pro"), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
});

test("opening a compare URL resolves catalog products and ignores unknown slugs", () => {
  const resolved = resolveCompareProducts(catalog, parseCompareParam("iphone-18-pro,iphone-17-pro"));
  assert.equal(resolved.left.fields.productName, "iPhone 18 Pro");
  assert.equal(resolved.right.fields.productName, "iPhone 17 Pro");

  const missing = resolveCompareProducts(catalog, parseCompareParam("missing-product,iphone-17-pro"));
  assert.equal(missing.left, null);
  assert.equal(missing.right.fields.slug, "iphone-17-pro");
});

test("compare stays on the same generation line and falls back when a URL mixes lines", () => {
  assert.deepEqual(normalizeCompareSelection(catalog, "iphone-18-pro", "iphone-17-pro"), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.deepEqual(normalizeCompareSelection(catalog, "iphone-18-pro", "iphone-18-pro-max"), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.deepEqual(normalizeCompareSelection(catalog, "iphone-18-pro", "macbook-neo"), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.equal(normalizeCompareSelection(catalog, "macbook-neo", "iphone-18-pro"), null);
});

test("compare launch prefers the previous generation and stays closed for standalone products", () => {
  assert.deepEqual(getCompareLaunchState(catalog[2], catalog), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.deepEqual(getCompareLaunchState(catalog[1], catalog), {
    leftSlug: "iphone-17-pro",
    rightSlug: "iphone-16-pro",
  });
  assert.deepEqual(getCompareLaunchState(catalog[4], catalog), {
    leftSlug: "macbook-neo",
    rightSlug: null,
  });
});

test("compare session supports swap, picker selection, URL load, and close", () => {
  const session = createCompareSession();
  session.open({ leftSlug: "iphone-18-pro", rightSlug: "iphone-17-pro" });
  assert.equal(session.getState().isOpen, true);
  assert.equal(session.getState().search, "?compare=iphone-18-pro,iphone-17-pro");

  session.swap();
  assert.deepEqual(session.getState(), {
    leftSlug: "iphone-17-pro",
    rightSlug: "iphone-18-pro",
    isOpen: true,
    search: "?compare=iphone-17-pro,iphone-18-pro",
  });

  session.selectRight("iphone-16-pro");
  assert.equal(session.getState().rightSlug, "iphone-16-pro");

  session.loadFromSearch("?compare=iphone-18-pro,iphone-17-pro");
  assert.equal(session.getState().leftSlug, "iphone-18-pro");
  assert.equal(session.getState().isOpen, true);

  session.close();
  assert.deepEqual(session.getState(), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
    isOpen: false,
    search: "",
  });
});

test("same-line pickers list newest generations first and skip the other selected model", () => {
  assert.deepEqual(swapComparePair("a", "b"), { leftSlug: "b", rightSlug: "a" });
  assert.deepEqual(
    filterCatalogForPicker(catalog, "", { excludeSlug: "iphone-18-pro", lineKey: "iPhone Pro" }).map(
      (product) => product.fields.slug,
    ),
    ["iphone-17-pro", "iphone-16-pro"],
  );
  assert.equal(
    filterCatalogForPicker(catalog, "iphone 18", { lineKey: "iPhone Pro" }).some(
      (product) => product.fields.slug === "iphone-18-pro-max",
    ),
    false,
  );
  assert.equal(formatReleaseGap(catalog[1], catalog[2]), "12 months newer");
  assert.equal(formatGenerationGap(catalog[2], catalog[1], catalog), "1 generation apart · 12 months newer");
  assert.equal(getOfficialSource(catalog[4]).url, "https://www.apple.com/newsroom/macbook-neo");
});

test("generation steppers skip the model already shown on the other side", () => {
  assert.equal(getGenerationStep(catalog[2], catalog, "older")?.fields.productName, "iPhone 17 Pro");
  assert.equal(
    getGenerationStep(catalog[1], catalog, "older", { excludeSlug: "iphone-16-pro" })?.fields.productName,
    undefined,
  );
  assert.equal(
    getGenerationStep(catalog[2], catalog, "older", { excludeSlug: "iphone-17-pro" })?.fields.productName,
    "iPhone 16 Pro",
  );
  assert.equal(getGenerationStep(catalog[0], catalog, "newer")?.fields.productName, "iPhone 17 Pro");
});

test("feature diffs categorize customer-facing upgrades and keep shared bullets muted", () => {
  assert.equal(categorizeFeature("A20 Pro chip"), "chip");
  assert.equal(categorizeFeature("48MP Fusion Main camera with variable aperture"), "camera");
  assert.equal(categorizeFeature("Smaller Dynamic Island"), "display");
  assert.equal(categorizeFeature("Improved battery life"), "battery");
  assert.equal(categorizeFeature("iOS 27 with Apple Intelligence and Siri AI"), "chip");

  const diff = buildCompareDiff(catalog[2], catalog[1], { newerSide: "left" });
  assert.deepEqual(diff.upgrades.slice(0, 3), [
    "A20 Pro chip",
    "iOS 27 with Apple Intelligence and Siri AI",
    "48MP Fusion Main camera with variable aperture",
  ]);
  const battery = diff.categories.find((category) => category.id === "battery");
  assert.deepEqual(battery.shared, ["Improved battery life"]);
  const chip = diff.categories.find((category) => category.id === "chip");
  assert.equal(chip.newerOnly.includes("A20 Pro chip"), true);
  assert.equal(chip.olderOnly.includes("A19 Pro chip"), true);
});
