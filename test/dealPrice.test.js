import assert from "node:assert/strict";
import test from "node:test";
import { getDealPrice, getDealSaving } from "../src/dealPrice.js";
import { getBestDiscounts } from "../src/dealsCatalog.js";
import { bestDeals } from "../scripts/build-news.mjs";

const deal = (over) => ({
  productSlug: "mac",
  region: "US",
  currency: "USD",
  status: "active",
  inStock: true,
  currentPrice: 1099,
  referencePrice: 1299,
  referencePriceSource: "apple-refurbished-original",
  savingsAmount: 200,
  savingsPercent: 15.4,
  verifiedAt: "2026-12-30T12:00:00Z",
  ...over,
});

test("a checked higher price in the same market is crossed out, with the saving", () => {
  assert.deepEqual(getDealPrice(deal()), { current: "$1,099", reference: "$1,299", savings: "$200" });
  const canada = getDealPrice(deal({ region: "CA", currency: "CAD" }));
  assert.deepEqual(canada, { current: "CA$1,099", reference: "CA$1,299", savings: "CA$200" });
  const large = getDealPrice(deal({ currentPrice: 12999.99, referencePrice: 14999 }));
  assert.deepEqual(large, { current: "$12,999.99", reference: "$14,999", savings: "$1,999.01" });
  // The saving is worked out here, so a wrong stored figure is never shown.
  assert.equal(getDealPrice(deal({ savingsAmount: 900 })).savings, "$200");
});

test("no saving is shown without a valid higher reference", () => {
  const bad = [
    { referencePrice: undefined },
    { referencePrice: null },
    { referencePrice: "1299" },
    { referencePrice: NaN },
    { referencePrice: Infinity },
    { referencePrice: -1 },
    { referencePrice: 1099 },
    { referencePrice: 999 },
    { currentPrice: 0 },
    { currentPrice: null },
    { referencePriceSource: "" },
    { verifiedAt: undefined },
    { currency: undefined },
    { currency: "CAD" },
    { region: "CA" },
    { region: undefined },
  ];
  for (const over of bad) {
    const price = getDealPrice(deal(over));
    assert.equal(getDealSaving(deal(over)), null, JSON.stringify(over));
    assert.equal(price.reference + price.savings, "", JSON.stringify(over));
  }
});

test("the carousel and the News rows only claim savings that hold up", () => {
  const good = deal({ dealId: "good" });
  const bad = deal({ dealId: "bad", currentPrice: 500, referencePrice: null, savingsPercent: 90 });
  const picks = getBestDiscounts([
    { productSlug: "mac", options: [bad, good] },
    { productSlug: "ipad", options: [bad] },
  ]);
  assert.deepEqual(picks.map((pick) => pick.deal.dealId), ["good"]);
  const found = bestDeals([bad, good, deal({ region: "CA", currency: "CAD", currentPrice: 100 })]).get("mac");
  assert.equal(found.cheapest.dealId, "good");
  assert.equal(found.savingsPercent, 15.4);
});
