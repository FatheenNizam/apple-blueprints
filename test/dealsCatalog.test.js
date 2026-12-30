import { getBestDiscounts, groupDealsByProduct, matchesDealQuery, parseDealSearchParams } from "../src/dealsCatalog.js";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  formatCompactVerifiedAge,
  formatDealConfiguration,
  formatDealPrice,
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
  assert.equal(formatDealPrice(4249, "USD"), "$4,249");
  assert.equal(formatDealPrice(4999, "USD"), "$4,999");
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
  assert.equal(
    formatDealConfiguration(
      "Apple Watch SE 3 GPS+Cellular, 40mm Starlight Aluminum Case with M/L Starlight Sport Band",
      "Apple Watch SE (3rd generation)",
    ),
    "GPS + Cellular · 40mm Starlight Aluminum Case with M/L Starlight Sport Band",
  );
  assert.equal(
    formatDealConfiguration("24-inch iMac Apple M4 Chip with 8-Core CPU and 8-Core GPU - Silver", "iMac (M4)"),
    "24-inch · Apple M4 Chip with 8-Core CPU and 8-Core GPU · Silver",
  );
  assert.equal(
    formatDealConfiguration(
      "24-inch iMac Apple M4 Chip with 10-Core CPU and 10-Core GPU, Gigabit Ethernet- Silver",
      "iMac (M4)",
    ),
    "24-inch · Apple M4 Chip with 10-Core CPU and 10-Core GPU · Gigabit Ethernet · Silver",
  );
  assert.equal(getRetailerShortName({ retailerId: "apple-refurbished-us", displayName: "Apple Certified Refurbished" }), "Apple");
  assert.equal(getRetailerShortName({ retailerId: "best-buy-us", displayName: "Best Buy" }), "Best Buy");
  assert.equal(retailerCommunicatesCondition("Apple Certified Refurbished", "refurbished"), true);
  assert.equal(retailerCommunicatesCondition("Best Buy", "refurbished"), false);
  assert.equal(formatCompactVerifiedAge("2026-12-22T05:00:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 10h ago");
  assert.equal(formatCompactVerifiedAge("2026-12-22T14:48:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 12m ago");
  assert.equal(formatCompactVerifiedAge("2026-12-20T15:00:00.000Z", Date.parse("2026-12-22T15:00:00.000Z")), "Verified 2d ago");
});

test("formatted deal configurations drop repeated product names, stray numbers, and edge dots", async () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), "..");
  const deals = JSON.parse(await readFile(join(root, "src/data/deals.json"), "utf8")).deals;
  const catalog = JSON.parse(await readFile(join(root, "src/generated/catalog-data.json"), "utf8"));
  const productsBySlug = new Map(catalog.products.items.map((product) => [product.fields.slug, product]));

  assert.ok(deals.length > 0);
  for (const deal of deals) {
    const product = productsBySlug.get(deal.productSlug);
    const name = product.fields.productName;
    const formatted = formatDealConfiguration(deal.configuration.summary, name);
    const core = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
    assert.equal(formatted.startsWith("·") || formatted.endsWith("·"), false, formatted);
    assert.doesNotMatch(formatted, /^\d+\s/, formatted);
    assert.doesNotMatch(formatted, new RegExp(`(?:^|\\s)${core.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:\\s|$)`, "i"), formatted);
    assert.doesNotMatch(formatted, /GPS\+Cellular/i, formatted);
  }
});

test("one card per model leads with the lowest price and keeps every option", () => {
  const deals = [
    { dealId: "a", productSlug: "mbp", currentPrice: 4249, savingsPercent: 15 },
    { dealId: "b", productSlug: "air", currentPrice: 899, savingsPercent: 10 },
    { dealId: "c", productSlug: "mbp", currentPrice: 1699, savingsPercent: 8 },
  ];
  const checked = { region: "US", currency: "USD", referencePriceSource: "apple-refurbished-original", verifiedAt: "2026-12-22T00:00:00Z" };
  for (const deal of deals) Object.assign(deal, checked, { referencePrice: deal.currentPrice + 100 });
  const groups = groupDealsByProduct(deals, "relevance");
  assert.deepEqual(groups.map((group) => group.productSlug), ["mbp", "air"]);
  assert.equal(groups[0].lead.dealId, "c");
  assert.equal(groups[0].fromPrice, true);
  assert.equal(groups[0].options.length, 2);
  assert.equal(groupDealsByProduct(deals, "savings-percent")[0].lead.dealId, "a");
  assert.equal(getBestDiscounts(groups)[0].deal.dealId, "a");
});

test("search matches product names and old tab links keep their order", () => {
  const product = { fields: { productName: "MacBook Pro 16-inch" } };
  assert.equal(matchesDealQuery(product, {}, "macbook 16"), true);
  assert.equal(matchesDealQuery(product, {}, "ipad"), false);
  assert.equal(parseDealSearchParams("?tab=best-discounts").sort, "savings-percent");
  assert.equal(parseDealSearchParams("?q=ipad").query, "ipad");
});
