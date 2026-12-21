import assert from "node:assert/strict";
import test from "node:test";
import {
  getCatalogDocumentTitle,
  getCatalogHomePath,
  getCatalogViewFromPath,
  getLegacyBuyGuideRedirect,
  getProductDetailPath,
  isBuyersGuidePath,
} from "../src/catalogView.js";

test("Buyer's Guide paths include the dedicated route and trailing slash", () => {
  assert.equal(isBuyersGuidePath("/buyers-guide"), true);
  assert.equal(isBuyersGuidePath("/buyers-guide/"), true);
  assert.equal(isBuyersGuidePath("/buyers-guide/product/iphone-18-pro"), true);
  assert.equal(isBuyersGuidePath("/"), false);
  assert.equal(isBuyersGuidePath("/product/iphone-18-pro"), false);
  assert.equal(getCatalogViewFromPath("/buyers-guide"), "buy-guide");
  assert.equal(getCatalogViewFromPath("/"), "timeline");
});

test("product and close paths stay on the current catalog view", () => {
  assert.equal(getProductDetailPath("iphone-17e", "/"), "/product/iphone-17e");
  assert.equal(getProductDetailPath("iphone-17e", "/buyers-guide"), "/buyers-guide/product/iphone-17e");
  assert.equal(getCatalogHomePath("/buyers-guide/product/iphone-17e"), "/buyers-guide");
  assert.equal(getCatalogHomePath("/product/iphone-17e"), "/");
});

test("legacy buy or wait query params redirect to the dedicated Buyer's Guide route", () => {
  assert.equal(getLegacyBuyGuideRedirect("?view=buy-or-wait"), "/buyers-guide");
  assert.equal(getLegacyBuyGuideRedirect("view=buy-guide"), "/buyers-guide");
  assert.equal(getLegacyBuyGuideRedirect("?view=timeline"), null);
  assert.equal(getCatalogDocumentTitle("/buyers-guide"), "Buyer's Guide | Apple Blueprints");
  assert.equal(
    getCatalogDocumentTitle("/"),
    "Apple Blueprints | Keeping track of Apple's upcoming products",
  );
});
