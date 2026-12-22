import assert from "node:assert/strict";
import test from "node:test";
import {
  formatCompactVerifiedAge,
  formatDealConfiguration,
  formatDealPriceAmount,
  getDealRelevanceScore,
  getRetailerShortName,
  retailerCommunicatesCondition,
  sortDeals,
} from "../src/dealsCatalog.js";

const catalogProducts = [
  {
    fields: {
      slug: "iphone-16",
      productName: "iPhone 16",
      productLine: "iPhone",
      status: "released",
      releasedDate: "2024-09-20T00:00-04:00",
    },
  },
  {
    fields: {
      slug: "iphone-18-pro",
      productName: "iPhone 18 Pro",
      productLine: "iPhone Pro",
      status: "released",
      releasedDate: "2026-09-18T00:00-04:00",
    },
  },
];

test("relevance sort uses savings and Buyer's Guide score, never affiliate commission", () => {
  const deals = [
    {
      dealId: "a",
      productSlug: "iphone-16",
      savingsAmount: 80,
      savingsPercent: 10,
      currentPrice: 700,
      verifiedAt: "2026-12-22T00:00:00.000Z",
      commission: 50,
    },
    {
      dealId: "b",
      productSlug: "iphone-18-pro",
      savingsAmount: 80,
      savingsPercent: 10,
      currentPrice: 1100,
      verifiedAt: "2026-12-22T00:00:00.000Z",
      commission: 0,
    },
  ];

  const productsBySlug = new Map(catalogProducts.map((product) => [product.fields.slug, product]));
  const ranked = sortDeals(deals, "relevance", { productsBySlug, catalogProducts });
  const reversedCommission = sortDeals(
    deals.map((deal) => ({ ...deal, commission: deal.commission === 50 ? 0 : 99 })),
    "relevance",
    { productsBySlug, catalogProducts },
  );

  assert.deepEqual(
    ranked.map((deal) => deal.dealId),
    reversedCommission.map((deal) => deal.dealId),
  );
  assert.equal(getDealRelevanceScore(deals[0], { verdict: "buy" }) > getDealRelevanceScore(deals[0], { verdict: "wait" }), true);
  assert.equal("commission" in { savingsAmount: 1, savingsPercent: 1 }, false);
});

test("deal card helpers format prices, configuration, retailers, and compact verification times", () => {
  assert.equal(formatDealPriceAmount(3059, "USD"), "$3,059");
  assert.equal(
    formatDealConfiguration(
      "Studio Display XDR - Nano-texture glass - Tilt- and height-adjustable stand",
      "Studio Display XDR",
    ),
    "Nano-texture glass · Tilt- and height-adjustable stand",
  );
  assert.equal(
    formatDealConfiguration("Refurbished Studio Display - Nano-texture glass - Tilt-adjustable stand", "Studio Display (2026)"),
    "Nano-texture glass · Tilt-adjustable stand",
  );
  assert.equal(
    formatDealConfiguration("Apple Studio Display, Nano-texture glass, Tilt adjustable stand", "Studio Display"),
    "Nano-texture glass · Tilt adjustable stand",
  );
  assert.equal(
    formatDealConfiguration("14-inch MacBook Pro Apple M5 Pro chip with 15-Core CPU and 16-Core GPU - Silver", "MacBook Pro 14-inch (M5 Pro / M5 Max)"),
    "Apple M5 Pro chip with 15-Core CPU and 16-Core GPU · Silver",
  );
  assert.equal(getRetailerShortName({ retailerId: "apple-refurbished-us", displayName: "Apple Certified Refurbished" }), "Apple");
  assert.equal(getRetailerShortName({ retailerId: "best-buy-us", displayName: "Best Buy" }), "Best Buy");
  assert.equal(retailerCommunicatesCondition("Apple Certified Refurbished", "refurbished"), true);
  assert.equal(retailerCommunicatesCondition("Best Buy", "refurbished"), false);
  assert.equal(formatCompactVerifiedAge("2026-12-22T05:00:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 10h ago");
  assert.equal(formatCompactVerifiedAge("2026-12-22T14:48:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 12m ago");
  assert.equal(formatCompactVerifiedAge("2026-12-20T15:00:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 2d ago");
});
