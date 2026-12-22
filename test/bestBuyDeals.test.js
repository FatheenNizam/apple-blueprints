import assert from "node:assert/strict";
import test from "node:test";
import {
  bestBuyDealFromProduct,
  matchBestBuyProductSlug,
  parseBestBuyBuyingOptions,
  parseBestBuyProductsResponse,
} from "../scripts/deals-lib.mjs";
import { syncBestBuyDeals } from "../scripts/sync-deals.mjs";

const catalogProducts = [
  { fields: { slug: "macbook-air-13-inch-m5", productName: "MacBook Air 13-inch (M5)" } },
  { fields: { slug: "iphone-16", productName: "iPhone 16" } },
];

const productsPayload = {
  totalPages: 1,
  products: [
    {
      sku: 6418599,
      name: "Apple MacBook Air 13-inch (M5)",
      salePrice: 999.99,
      regularPrice: 1099.99,
      url: "https://www.bestbuy.com/site/apple-macbook-air-13-inch-m5/6418599.p",
      upc: "123456789012",
      modelNumber: "MC6T4LL/A",
      condition: "new",
      onlineAvailability: true,
      color: "Sky Blue",
      manufacturer: "Apple",
    },
  ],
};

test("Best Buy parser and matcher use mocked API responses", () => {
  const products = parseBestBuyProductsResponse(productsPayload);
  assert.equal(products.length, 1);
  assert.equal(matchBestBuyProductSlug(products[0], catalogProducts), "macbook-air-13-inch-m5");

  const deal = bestBuyDealFromProduct(products[0], {
    productSlug: "macbook-air-13-inch-m5",
    verifiedAt: "2026-12-22T06:16:17.030Z",
    condition: "new",
  });
  assert.equal(deal.retailerId, "best-buy-us");
  assert.equal(deal.savingsAmount, 100);
  assert.equal(deal.configuration.upc, "123456789012");

  const options = parseBestBuyBuyingOptions({
    results: [{ sku: 6418599, price: 899.99, regularPrice: 1099.99, url: products[0].url, condition: "open-box" }],
  });
  const openBox = bestBuyDealFromProduct(products[0], {
    productSlug: "macbook-air-13-inch-m5",
    verifiedAt: "2026-12-22T06:16:17.030Z",
    condition: "open-box",
    buyingOption: options[0],
  });
  assert.equal(openBox.condition, "open-box");
  assert.equal(openBox.currentPrice, 899.99);
});

test("Best Buy sync skips without an API key and works with mocked responses", async () => {
  const skipped = await syncBestBuyDeals({ catalogProducts, apiKey: "" });
  assert.deepEqual(skipped, []);

  const fetchImpl = async (url) => {
    const href = String(url);
    if (href.includes("/buyingOptions")) {
      return {
        ok: true,
        status: 200,
        url: href,
        text: async () =>
          JSON.stringify({
            results: [
              {
                sku: 6418599,
                price: 899.99,
                regularPrice: 1099.99,
                url: "https://www.bestbuy.com/site/apple-macbook-air-13-inch-m5/6418599.p",
                condition: "open-box",
                available: true,
              },
            ],
          }),
      };
    }

    return {
      ok: true,
      status: 200,
      url: href,
      text: async () => JSON.stringify(productsPayload),
    };
  };

  const deals = await syncBestBuyDeals({
    catalogProducts,
    apiKey: "test-key",
    fetchImpl,
    now: new Date("2026-12-22T06:16:17.030Z"),
  });

  assert.ok(deals.some((deal) => deal.condition === "new"));
  assert.ok(deals.some((deal) => deal.condition === "open-box"));
  assert.ok(deals.every((deal) => deal.productSlug === "macbook-air-13-inch-m5"));
});
