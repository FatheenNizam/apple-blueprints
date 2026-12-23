import assert from "node:assert/strict";
import test from "node:test";
import { getAmazonCards } from "../src/amazonLink.js";
import { createDefaultDealFilters } from "../src/dealsCatalog.js";
import { freshAmazonDeals, withAmazonDeals } from "../src/amazonFeed.js";
import { createClient } from "../scripts/amazon/creators-api.mjs";
import { titleMatches, verifyDeal } from "../scripts/amazon/rules.mjs";
import { buildFeed, contentfulEntries, fallbackFeed } from "../scripts/amazon/update-deals.mjs";

const now = new Date("2027-01-05T12:00:00Z");
const product = { slug: "macbook-air-13-inch-m5", productName: "MacBook Air 13-inch (M5)", startingPrice: 1299 };
const products = new Map([[product.slug, product]]);

function item(asin, { price = 1099, basis = 1299, title, brand = "Apple", offer = {} } = {}) {
  return {
    asin,
    detailPageURL: `https://www.amazon.com/dp/${asin}?tag=blueprints00-20&linkCode=ogi`,
    itemInfo: {
      title: { displayValue: title ?? "Apple 2026 MacBook Air 13-inch Laptop with M5 chip; Silver" },
      byLineInfo: { brand: { displayValue: brand } },
      productInfo: { color: { displayValue: "Silver" }, size: { displayValue: "13-inch" } },
    },
    offersV2: {
      listings: [
        {
          isBuyBoxWinner: true,
          condition: { value: "New" },
          availability: { type: "IN_STOCK" },
          merchantInfo: { name: "Amazon.com" },
          price: {
            money: { amount: price, currency: "USD" },
            savingBasis: { money: { amount: basis, currency: "USD" }, savingBasisType: "LIST_PRICE" },
          },
          ...offer,
        },
      ],
    },
  };
}

const entry = (asin) => ({ asin, productSlug: product.slug });

test("titles must name the exact model, size and chip", () => {
  const yes = [
    ["Apple 2026 MacBook Air 13-inch Laptop with M5 chip", "MacBook Air 13-inch (M5)"],
    ["Apple AirPods Pro 3 Wireless Earbuds", "AirPods Pro (3rd generation)"],
    ["Apple iPhone 17, 256GB, Black", "iPhone 17"],
    ['Apple MacBook Pro 14" Laptop with M5 Max chip', "MacBook Pro 14-inch (M5 Pro / M5 Max)"],
  ];
  const no = [
    ["Apple 2026 MacBook Air 15-inch Laptop with M5 chip", "MacBook Air 13-inch (M5)"],
    ["Apple 2025 MacBook Air 13-inch Laptop with M4 chip", "MacBook Air 13-inch (M5)"],
    ["Apple 2026 MacBook Pro 14-inch with M5 Pro chip", "MacBook Pro 14-inch (M6)"],
    ["Apple iPhone 17 Pro Max 256GB", "iPhone 17"],
    ["Apple iPhone 17e 256GB", "iPhone 17"],
    ["Apple MacBook Air 13-inch M5 (Renewed)", "MacBook Air 13-inch (M5)"],
    ["Case Compatible with Apple MacBook Air 13-inch M5", "MacBook Air 13-inch (M5)"],
    ["Apple Studio Display XDR", "Studio Display (2026)"],
    ["Apple AirPods Pro 2 Wireless Earbuds", "AirPods Pro (3rd generation)"],
  ];
  for (const [title, name] of yes) assert.equal(titleMatches(title, name), true, `${title} / ${name}`);
  for (const [title, name] of no) assert.equal(titleMatches(title, name), false, `${title} / ${name}`);
});

test("only verified, brand-new, in-stock discounts of at least 5% pass", () => {
  const check = (options) => verifyDeal(item("B000000001", options), entry("B000000001"), product, now);
  const { deal } = check();
  assert.equal(deal.currentPrice, 1099);
  assert.equal(deal.savingsPercent, 15.4);
  assert.equal(deal.expiresAt, "2027-01-06T12:00:00.000Z");
  assert.ok(check({ price: 1234.05 }).deal, "exactly 5% off passes");
  const bad = [
    { price: 1240 },
    { basis: 1499 },
    { brand: "MOSISO" },
    { offer: { condition: { value: "Used" } } },
    { offer: { availability: { type: "OUT_OF_STOCK" } } },
    { offer: { merchantInfo: { name: "Some Seller" } } },
    { offer: { isBuyBoxWinner: false } },
    { offer: { dealDetails: { accessType: "PRIME_EXCLUSIVE" } } },
    { offer: { dealDetails: { endTime: "2027-01-05T11:00:00Z" } } },
  ];
  for (const options of bad) assert.ok(check(options).rejected, JSON.stringify(options));
});

test("feed dedupes by ASIN, drops missing items and honours hidden listings", async () => {
  const calls = [];
  const client = {
    search: async () => {
      calls.push("search");
      return [item("B000000001"), item("B000000001"), item("B000000002"), item("B000000003", { title: "Apple iPad" })];
    },
    getItems: async (asins) => asins.filter((asin) => asin !== "B000000002").map((asin) => item(asin)),
  };
  const first = await buildFeed({ client, products, now });
  assert.deepEqual(first.feed.candidates.map((c) => c.asin), ["B000000001", "B000000002"]);
  assert.deepEqual(first.feed.deals.map((d) => d.asin), ["B000000001"]);

  // An hour later: refresh only. Six hours later: search again.
  await buildFeed({ client, products, previous: first.feed, now: new Date(now.getTime() + 3600e3) });
  assert.equal(calls.length, 1);
  await buildFeed({ client, products, previous: first.feed, now: new Date(now.getTime() + 6 * 3600e3) });
  assert.equal(calls.length, 2);

  const hidden = await buildFeed({ client, products, curated: [{ ...entry("B000000001"), hidden: true }], now });
  assert.equal(hidden.feed.deals.length, 0);
});

test("failed runs never keep Amazon prices near 24 hours; the site hides stale ones", async () => {
  const feed = { generatedAt: now.toISOString(), candidates: [], deals: [{ retailerId: "amazon-us", verifiedAt: now.toISOString(), expiresAt: new Date(now.getTime() + 24 * 3600e3).toISOString() }] };
  assert.equal(fallbackFeed(feed, new Date(now.getTime() + 3600e3)), feed);
  assert.equal(fallbackFeed(feed, new Date(now.getTime() + 21 * 3600e3)).deals.length, 0);
  assert.equal(freshAmazonDeals(feed, now.getTime() + 3600e3).length, 1);
  assert.equal(freshAmazonDeals(feed, now.getTime() + 25 * 3600e3).length, 0);
  const snapshot = { deals: [] };
  assert.equal(await withAmazonDeals(snapshot, ""), snapshot);
  assert.equal(await withAmazonDeals(snapshot, "x", async () => { throw new Error("offline"); }), snapshot);
});

test("API client signs in once, batches ten ASINs and retries throttling", async () => {
  const requests = [];
  let throttled = false;
  const fetchImpl = async (url, options) => {
    requests.push({ url, body: JSON.parse(options.body), headers: options.headers });
    if (url.includes("/auth/")) return { ok: true, json: async () => ({ access_token: "t" }) };
    if (!throttled) {
      throttled = true;
      return { ok: false, status: 429, json: async () => ({}) };
    }
    return { ok: true, json: async () => ({ itemsResult: { items: [] } }) };
  };
  const client = createClient({ clientId: "id", clientSecret: "s", partnerTag: "blueprints00-20", fetchImpl, pause: async () => {} });
  await client.getItems(Array.from({ length: 12 }, (_, i) => `B${i}`));
  assert.equal(requests.filter((r) => r.url.includes("/auth/")).length, 1);
  const calls = requests.filter((r) => r.url.endsWith("/getItems"));
  assert.deepEqual(calls.map((r) => r.body.itemIds.length), [10, 10, 2]);
  assert.equal(calls[0].body.partnerTag, "blueprints00-20");
  assert.equal(calls[0].headers["x-marketplace"], "www.amazon.com");
});

test("Contentful overrides are optional", async () => {
  assert.deepEqual(await contentfulEntries({}), []);
  const env = { CONTENTFUL_SPACE_ID: "s", CONTENTFUL_ACCESS_TOKEN: "t" };
  assert.deepEqual(await contentfulEntries(env, async () => ({ ok: false, status: 400 })), []);
});

test("Amazon gets its own unpriced cards, replaced by priced API deals", () => {
  const productsBySlug = new Map([["macbook-neo", { fields: { slug: "macbook-neo", productName: "MacBook Neo", status: "released", availability: "current" } }]]);
  const args = {
    productsBySlug,
    affiliates: { programs: [{ retailerId: "amazon-us", status: "approved", partnerTag: "blueprints00-20" }] },
    curated: [{ asin: "B0GR6F79MT", productSlug: "macbook-neo" }],
    filters: createDefaultDealFilters(),
  };
  const [card] = getAmazonCards(args);
  assert.match(card.link.href, /amazon\.com\/dp\/B0GR6F79MT\?tag=blueprints00-20/);
  assert.equal(getAmazonCards({ ...args, deals: [{ retailerId: "amazon-us", productSlug: "macbook-neo" }] }).length, 0);
  for (const change of [{ retailer: "best-buy-us" }, { condition: "refurbished" }, { priceRange: "under-300" }, { tab: "best-discounts" }]) {
    assert.equal(getAmazonCards({ ...args, filters: { ...args.filters, ...change } }).length, 0, JSON.stringify(change));
  }
});
