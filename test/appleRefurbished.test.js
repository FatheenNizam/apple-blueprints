import assert from "node:assert/strict";
import test from "node:test";
import {
  appleDealFromTile,
  extractRefurbGridBootstrap,
  matchAppleRefurbishedSlug,
  parseAppleProductPage,
  parseAppleRefurbishedTiles,
} from "../scripts/deals-lib.mjs";

const tile = {
  title: "Refurbished 13-inch MacBook Air Apple M5 chip with 10-Core CPU and 8-Core GPU - Silver",
  partNumber: "FDH74LL/A",
  productDetailsUrl:
    "/shop/product/fdh74ll/a/Refurbished-13-inch-MacBook-Air-Apple-M5-chip-with-10-Core-CPU-and-8-Core-GPU-Silver",
  filters: {
    dimensions: {
      dimensionCapacity: "512gb",
      dimensionScreensize: "13inch",
      refurbClearModel: "macbookair",
      dimensionRelYear: "2026",
      dimensionColor: "silver",
      tsMemorySize: "16gb",
    },
  },
  price: {
    currentPrice: { raw_amount: "1099.00" },
    originalProductAmount: 1299,
  },
  omnitureModel: { basePartNumber: "FDH74" },
};

test("Apple refurbished matcher maps exact catalog products and skips unknown models", () => {
  assert.equal(matchAppleRefurbishedSlug(tile), "macbook-air-13-inch-m5");
  assert.equal(
    matchAppleRefurbishedSlug({
      title: "Refurbished Apple Watch Series 11 GPS, 42mm Jet Black Aluminum Case",
      filters: { dimensions: { refurbClearModel: "watchseries11" } },
    }),
    "apple-watch-series-11",
  );
  assert.equal(
    matchAppleRefurbishedSlug({
      title: "Refurbished Mystery Device",
      filters: { dimensions: { refurbClearModel: "unknown" } },
    }),
    null,
  );
});

test("Apple refurbished parser reads bootstrap tiles and product page prices", () => {
  const html = `<script>window.REFURB_GRID_BOOTSTRAP = ${JSON.stringify({ tiles: [tile] })};</script>`;
  assert.equal(extractRefurbGridBootstrap(html).tiles.length, 1);
  assert.equal(parseAppleRefurbishedTiles(html)[0].partNumber, "FDH74LL/A");

  const page = parseAppleProductPage(`
    <title>Refurbished 13-inch MacBook Air Apple M5 chip - Silver - Apple</title>
    "currentPrice":{"amount":"$1,099.00","raw_amount":"1099.00"}
    "originalProductAmount":1299.00
    Add to Bag
  `);
  assert.equal(page.currentPrice, 1099);
  assert.equal(page.referencePrice, 1299);
  assert.equal(page.inStock, true);
});

test("Apple refurbished deals keep verified savings and omit listings without a reference price", () => {
  const deal = appleDealFromTile(tile, {
    productSlug: "macbook-air-13-inch-m5",
    verifiedAt: "2026-12-22T06:16:17.030Z",
  });
  assert.equal(deal.currentPrice, 1099);
  assert.equal(deal.referencePrice, 1299);
  assert.equal(deal.savingsAmount, 200);
  assert.equal(deal.condition, "refurbished");
  assert.match(deal.directUrl, /^https:\/\/www\.apple\.com\/shop\/product\//);

  const omitted = appleDealFromTile(
    { ...tile, price: { currentPrice: { raw_amount: "1099.00" } } },
    { productSlug: "macbook-air-13-inch-m5", verifiedAt: "2026-12-22T06:16:17.030Z" },
  );
  assert.equal(omitted, null);
});

test("Apple refurbished deals keep the listing photo name, and only a plain name", () => {
  const options = { productSlug: "macbook-air-13-inch-m5", verifiedAt: "2026-12-22T06:16:17.030Z" };
  const named = (imageName) => appleDealFromTile({ ...tile, image: { imageName } }, options).imageName;
  assert.equal(named("refurb-mba13-m5-silver-202603"), "refurb-mba13-m5-silver-202603");
  assert.equal(named("../other?wid=1"), undefined);
  assert.equal(appleDealFromTile(tile, options).imageName, undefined);
});
