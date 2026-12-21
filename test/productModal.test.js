import assert from "node:assert/strict";
import test from "node:test";
import {
  formatProductHeroDate,
  getPrimaryProductSource,
  getProductShareUrl,
  getProductStatusLabel,
} from "../src/productModal.js";

test("product modal metadata uses short status labels and month-year dates", () => {
  assert.equal(getProductStatusLabel("released"), "Released");
  assert.equal(getProductStatusLabel("announced"), "Announced");
  assert.equal(getProductStatusLabel("rumored"), "Rumored");
  assert.equal(
    formatProductHeroDate({ fields: { releasedDate: "2026-09-18T00:00:00Z" } }),
    "Sep 2026",
  );
});

test("copy link builds a direct product URL and official source uses the first catalog source", () => {
  assert.equal(getProductShareUrl("iphone-18-pro", "https://appleblueprints.com"), "https://appleblueprints.com/product/iphone-18-pro");
  assert.equal(getProductShareUrl("", "https://appleblueprints.com"), "");
  assert.equal(
    getPrimaryProductSource({
      fields: {
        sources: [{ fields: { title: "Apple Newsroom", url: "https://www.apple.com/newsroom/" } }],
      },
    }).fields.title,
    "Apple Newsroom",
  );
  assert.equal(getPrimaryProductSource({ fields: {} }), null);
});
