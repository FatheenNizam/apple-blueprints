import assert from "node:assert/strict";
import test from "node:test";
import {
  clearCompareSearch,
  createCompareSession,
  filterCatalogForPicker,
  formatReleaseGap,
  getCompareLaunchState,
  getOfficialSource,
  parseCompareParam,
  readCompareState,
  resolveCompareProducts,
  serializeCompareParam,
  swapComparePair,
  writeCompareSearch,
} from "../src/compareState.js";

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
  createProduct({ name: "iPhone 17 Pro", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
  createProduct({ name: "iPhone 18 Pro", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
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

test("compare launch prefers the previous generation and stays picker-ready for standalone products", () => {
  assert.deepEqual(getCompareLaunchState(catalog[1], catalog), {
    leftSlug: "iphone-18-pro",
    rightSlug: "iphone-17-pro",
  });
  assert.deepEqual(getCompareLaunchState(catalog[0], catalog), {
    leftSlug: "iphone-17-pro",
    rightSlug: "iphone-18-pro",
  });
  assert.deepEqual(getCompareLaunchState(catalog[3], catalog), {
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

  session.selectRight("macbook-neo");
  assert.equal(session.getState().rightSlug, "macbook-neo");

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

test("swap helper, picker filtering, release gap, and official source selection", () => {
  assert.deepEqual(swapComparePair("a", "b"), { leftSlug: "b", rightSlug: "a" });
  assert.deepEqual(
    filterCatalogForPicker(catalog, "iphone 18", { excludeSlug: "iphone-18-pro-max" }).map((product) => product.fields.slug),
    ["iphone-18-pro"],
  );
  assert.equal(formatReleaseGap(catalog[0], catalog[1]), "12 months newer");
  assert.equal(formatReleaseGap(catalog[1], catalog[0]), "12 months older");
  assert.equal(getOfficialSource(catalog[3]).url, "https://www.apple.com/newsroom/macbook-neo");
});
