import assert from "node:assert/strict";
import test from "node:test";
import {
  BUYERS_GUIDE_DESCRIPTION,
  DEFAULT_DESCRIPTION,
  NOT_FOUND_TITLE,
  getCanonicalUrl,
  getProductSlugFromPath,
  getRouteSeo,
  isKnownAppPath,
} from "../src/seo.js";

test("known catalog and product paths are recognized", () => {
  assert.equal(isKnownAppPath("/"), true);
  assert.equal(isKnownAppPath("/buyers-guide"), true);
  assert.equal(isKnownAppPath("/buyers-guide/"), true);
  assert.equal(isKnownAppPath("/product/iphone-18-pro"), true);
  assert.equal(isKnownAppPath("/buyers-guide/product/iphone-18-pro"), true);
  assert.equal(isKnownAppPath("/missing-page"), false);
  assert.equal(getProductSlugFromPath("/product/mac-mini-m6-m5-pro"), "mac-mini-m6-m5-pro");
  assert.equal(getProductSlugFromPath("/buyers-guide/product/iphone-14"), "iphone-14");
});

test("route SEO covers timeline, buyers guide, products, and 404", () => {
  assert.deepEqual(getRouteSeo({ pathname: "/" }), {
    title: "Apple Blueprints | Keeping track of Apple's upcoming products",
    description: DEFAULT_DESCRIPTION,
    canonicalUrl: "https://appleblueprints.com/",
    robots: "index,follow",
  });
  assert.equal(getRouteSeo({ pathname: "/buyers-guide" }).description, BUYERS_GUIDE_DESCRIPTION);
  assert.equal(getRouteSeo({ pathname: "/buyers-guide" }).canonicalUrl, "https://appleblueprints.com/buyers-guide");
  assert.equal(
    getRouteSeo({ pathname: "/product/iphone-18-pro", productName: "iPhone 18 Pro" }).title,
    "iPhone 18 Pro | Apple Blueprints",
  );
  assert.equal(getRouteSeo({ pathname: "/does-not-exist" }).title, NOT_FOUND_TITLE);
  assert.equal(getRouteSeo({ pathname: "/does-not-exist" }).robots, "noindex,follow");
  assert.equal(getRouteSeo({ pathname: "/product/missing-slug", productMissing: true }).title, NOT_FOUND_TITLE);
  assert.equal(getRouteSeo({ pathname: "/product/missing-slug", productMissing: true }).robots, "noindex,follow");
  assert.equal(getCanonicalUrl("/buyers-guide/"), "https://appleblueprints.com/buyers-guide");
});
