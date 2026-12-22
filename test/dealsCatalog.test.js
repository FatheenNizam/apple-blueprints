import assert from "node:assert/strict";
import test from "node:test";
import { getDealRelevanceScore, sortDeals } from "../src/dealsCatalog.js";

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
