import assert from "node:assert/strict";
import test from "node:test";
import {
  getCatalogDocumentTitle,
  getCatalogHomePath,
  getCatalogViewFromPath,
  getLegacyBuyGuideRedirect,
  getLegacyProductRedirect,
  getProductDetailPath,
  isBuyersGuidePath,
  isComparePath,
  isDealsPath,
  isExplorePath,
} from "../src/catalogView.js";

test("Buyer's Guide paths include the dedicated route and trailing slash", () => {
  assert.equal(isBuyersGuidePath("/buyers-guide"), true);
  assert.equal(isBuyersGuidePath("/buyers-guide/"), true);
  assert.equal(isBuyersGuidePath("/buyers-guide/product/iphone-18-pro"), true);
  assert.equal(isBuyersGuidePath("/"), false);
  assert.equal(isBuyersGuidePath("/product/iphone-18-pro"), false);
  assert.equal(isExplorePath("/explore"), true);
  assert.equal(isExplorePath("/explore/"), true);
  assert.equal(isExplorePath("/explore/product/iphone-18-pro"), true);
  assert.equal(isExplorePath("/"), false);
  assert.equal(isComparePath("/compare"), true);
  assert.equal(isComparePath("/compare/"), true);
  assert.equal(isComparePath("/compare/product/iphone-17"), true);
  assert.equal(isComparePath("/"), false);
  assert.equal(isDealsPath("/deals"), true);
  assert.equal(isDealsPath("/deals/"), true);
  assert.equal(isDealsPath("/deals/product/iphone-17"), true);
  assert.equal(isDealsPath("/"), false);
  assert.equal(getCatalogViewFromPath("/buyers-guide"), "buy-guide");
  assert.equal(getCatalogViewFromPath("/explore"), "explore");
  assert.equal(getCatalogViewFromPath("/compare"), "compare");
  assert.equal(getCatalogViewFromPath("/deals"), "deals");
  assert.equal(getCatalogViewFromPath("/"), "home");
  assert.equal(getCatalogViewFromPath("/timeline"), "timeline");
});

test("product and close paths stay on the current catalog view", () => {
  assert.equal(getProductDetailPath("iphone-17e", "/"), "/product/iphone-17e");
  assert.equal(getProductDetailPath("iphone-17e", "/buyers-guide"), "/buyers-guide/product/iphone-17e");
  assert.equal(getProductDetailPath("iphone-17e", "/explore"), "/explore/product/iphone-17e");
  assert.equal(getProductDetailPath("iphone-17e", "/compare"), "/compare/product/iphone-17e");
  assert.equal(getProductDetailPath("iphone-17e", "/deals"), "/deals/product/iphone-17e");
  assert.equal(getCatalogHomePath("/buyers-guide/product/iphone-17e"), "/buyers-guide");
  assert.equal(getCatalogHomePath("/explore/product/iphone-17e"), "/explore");
  assert.equal(getCatalogHomePath("/compare/product/iphone-17e"), "/compare");
  assert.equal(getCatalogHomePath("/deals/product/iphone-17e"), "/deals");
  assert.equal(getCatalogHomePath("/product/iphone-17e"), "/timeline");
});

test("legacy buy or wait query params redirect to the dedicated Buyer's Guide route", () => {
  assert.equal(getLegacyBuyGuideRedirect("?view=buy-or-wait"), "/buyers-guide");
  assert.equal(getLegacyBuyGuideRedirect("view=buy-guide"), "/buyers-guide");
  assert.equal(getLegacyBuyGuideRedirect("?view=timeline"), null);
  assert.equal(getCatalogDocumentTitle("/buyers-guide"), "Buyer's Guide: Which Apple Products to Buy or Wait On | Apple Blueprints");
  assert.equal(getCatalogDocumentTitle("/explore"), "Explore Apple Products | Apple Blueprints");
  assert.equal(getCatalogDocumentTitle("/compare"), "Compare Apple Products | Apple Blueprints");
  assert.equal(getCatalogDocumentTitle("/deals"), "Apple Deals | Apple Blueprints");
  assert.equal(getCatalogDocumentTitle("/"), "Apple Buying Guide: Buy Now or Wait? | Apple Blueprints");
});

test("archived MagSafe charger slug redirects to the published product route", () => {
  assert.equal(getLegacyProductRedirect("/product/magsafe-charger-25w-qi2"), "/product/magsafe-charger-25w");
  assert.equal(
    getLegacyProductRedirect("/buyers-guide/product/magsafe-charger-25w-qi2"),
    "/buyers-guide/product/magsafe-charger-25w",
  );
  assert.equal(
    getLegacyProductRedirect("/explore/product/magsafe-charger-25w-qi2"),
    "/explore/product/magsafe-charger-25w",
  );
  assert.equal(
    getLegacyProductRedirect("/compare/product/magsafe-charger-25w-qi2"),
    "/compare/product/magsafe-charger-25w",
  );
  assert.equal(
    getLegacyProductRedirect("/deals/product/magsafe-charger-25w-qi2"),
    "/deals/product/magsafe-charger-25w",
  );
  assert.equal(getLegacyProductRedirect("/product/magsafe-charger-25w"), null);
  assert.equal(getLegacyProductRedirect("/product/iphone-18-pro"), null);
});
