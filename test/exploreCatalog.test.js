import assert from "node:assert/strict";
import test from "node:test";
import {
  BUDGET_TIERS,
  formatCurrentModelCount,
  getBudgetExploreProducts,
  getComingSoonExploreProducts,
  getCurrentExploreProducts,
  getExploreCategoryCounts,
  getExploreCategoryGroups,
  getExploreImageSrc,
  getExploreImageSrcSet,
  groupExploreProductsByCategory,
  productMatchesBudgetTier,
} from "../src/exploreCatalog.js";

function product({
  id,
  name,
  slug,
  productLine,
  status = "released",
  availability,
  startingPrice,
  releasedDate,
}) {
  return {
    sys: { id },
    fields: {
      productName: name,
      slug,
      productLine,
      status,
      availability,
      startingPrice,
      releasedDate,
    },
  };
}

const catalog = [
  product({
    id: "1",
    name: "iPhone 18 Pro",
    slug: "iphone-18-pro",
    productLine: "iPhone Pro",
    availability: "current",
    startingPrice: 1199,
    releasedDate: "2026-09-18",
  }),
  product({
    id: "2",
    name: "AirTag (2nd generation)",
    slug: "airtag-2nd-generation",
    productLine: "AirTag",
    availability: "current",
    startingPrice: 29,
    releasedDate: "2026-01-20",
  }),
  product({
    id: "3",
    name: "Mac mini (M6 / M5 Pro)",
    slug: "mac-mini-m6-m5-pro",
    productLine: "Mac mini",
    availability: "current",
    startingPrice: 899,
    releasedDate: "2026-09-22",
  }),
  product({
    id: "4",
    name: "iPhone 14",
    slug: "iphone-14",
    productLine: "iPhone",
    availability: "discontinued",
    startingPrice: 799,
    releasedDate: "2022-09-16",
  }),
  product({
    id: "5",
    name: "iPhone 18",
    slug: "iphone-18",
    productLine: "iPhone",
    status: "rumored",
    releasedDate: "2027-03-01",
  }),
  product({
    id: "6",
    name: "Studio Display XDR",
    slug: "studio-display-xdr",
    productLine: "Studio Display XDR",
    availability: "current",
    startingPrice: 2899,
    releasedDate: "2026-03-11",
  }),
];

test("explore categories stay in the nine existing groups", () => {
  assert.deepEqual(
    getExploreCategoryGroups().map((group) => group.label),
    ["iPhone", "Mac", "iPad", "Apple Watch", "AirPods", "Vision", "Home", "Displays", "Accessories"],
  );
});

test("current and coming soon lists ignore discontinued models and honor category filters", () => {
  assert.deepEqual(
    getCurrentExploreProducts(catalog).map((item) => item.fields.slug),
    ["iphone-18-pro", "mac-mini-m6-m5-pro", "airtag-2nd-generation", "studio-display-xdr"],
  );
  assert.deepEqual(
    getCurrentExploreProducts(catalog, "iphone").map((item) => item.fields.slug),
    ["iphone-18-pro"],
  );
  assert.deepEqual(
    getComingSoonExploreProducts(catalog).map((item) => item.fields.slug),
    ["iphone-18"],
  );
  assert.equal(getComingSoonExploreProducts(catalog, "mac").length, 0);
});

test("category counts only include current models", () => {
  const counts = getExploreCategoryCounts(catalog);
  assert.equal(counts.iphone, 1);
  assert.equal(counts.mac, 1);
  assert.equal(counts.accessories, 1);
  assert.equal(counts.displays, 1);
  assert.equal(counts.ipad, 0);
  assert.equal(formatCurrentModelCount(1), "1 current model");
  assert.equal(formatCurrentModelCount(4), "4 current models");
});

test("budget tiers use starting price and can be narrowed by category", () => {
  assert.equal(BUDGET_TIERS.length, 4);
  assert.equal(productMatchesBudgetTier(catalog[1], "under-300"), true);
  assert.equal(productMatchesBudgetTier(catalog[0], "700-1199"), true);
  assert.equal(productMatchesBudgetTier(catalog[2], "700-1199"), true);
  assert.equal(productMatchesBudgetTier(catalog[5], "1200-up"), true);
  assert.deepEqual(
    getBudgetExploreProducts(catalog, { tierId: "under-300" }).map((item) => item.fields.slug),
    ["airtag-2nd-generation"],
  );
  assert.deepEqual(
    getBudgetExploreProducts(catalog, { categoryId: "iphone", tierId: "under-300" }).map((item) => item.fields.slug),
    [],
  );
  assert.deepEqual(
    getBudgetExploreProducts(catalog, { categoryId: "mac", tierId: "700-1199" }).map((item) => item.fields.slug),
    ["mac-mini-m6-m5-pro"],
  );
});

test("explore image URLs request resized transparent WebP assets", () => {
  const url = "https://images.ctfassets.net/example/iphone-18-pro.png";
  assert.equal(getExploreImageSrc(url), `${url}?w=360&fm=webp&q=80`);
  assert.equal(getExploreImageSrcSet(url), `${url}?w=240&fm=webp&q=80 1x, ${url}?w=480&fm=webp&q=80 2x`);
  assert.equal(getExploreImageSrc(""), "");
});

test("explore grouping keeps category order and drops empty groups", () => {
  const groups = groupExploreProductsByCategory(getCurrentExploreProducts(catalog));
  assert.deepEqual(
    groups.map((group) => group.id),
    ["iphone", "mac", "displays", "accessories"],
  );
});
