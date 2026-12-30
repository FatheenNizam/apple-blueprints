import assert from "node:assert/strict";
import test from "node:test";
import { getCardDeal, pickCardDeals } from "../src/cardDeals.js";

const deal = (over) => ({
  dealId: "a",
  productSlug: "mac",
  retailerId: "apple-refurbished-us",
  region: "US",
  condition: "refurbished",
  currency: "USD",
  currentPrice: 1099,
  referencePrice: 1299,
  referencePriceSource: "apple-refurbished-original",
  savingsAmount: 200,
  directUrl: "https://www.apple.com/shop/product/x",
  inStock: true,
  status: "active",
  verifiedAt: "2026-12-27T18:00:00Z",
  ...over,
});

test("a product card takes the cheapest deal that is in stock", () => {
  const picked = pickCardDeals([
    deal({ dealId: "dear", currentPrice: 1299 }),
    deal({ dealId: "best" }),
    deal({ dealId: "gone", currentPrice: 500, inStock: false }),
    deal({ dealId: "old", currentPrice: 500, status: "archived" }),
    deal({ dealId: "no-saving", currentPrice: 500, referencePrice: 500 }),
    deal({ dealId: "no-reference", currentPrice: 500, referencePrice: null }),
    deal({ dealId: "amazon", currentPrice: 500, retailerId: "amazon-us" }),
  ]);
  assert.equal(picked.mac.dealId, "best");
  assert.deepEqual(Object.keys(picked), ["mac"]);
});

test("a deal unchecked for two days leaves the card", () => {
  const picked = pickCardDeals([deal({})]);
  const checked = Date.parse("2026-12-27T18:00:00Z");
  assert.ok(getCardDeal(picked, "mac", checked + 47 * 3600e3));
  assert.equal(getCardDeal(picked, "mac", checked + 49 * 3600e3), null);
  assert.equal(getCardDeal(picked, "ipad", checked), null);
});
