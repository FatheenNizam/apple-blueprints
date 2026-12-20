import assert from "node:assert/strict";
import test from "node:test";
import {
  damerauLevenshtein,
  getFuzzyDistanceThreshold,
  getFuzzySearchWords,
  tokenMatchesHaystack,
} from "../src/fuzzySearch.js";

function createProduct({
  productName,
  productLine,
  description = "",
  features = [],
  status = "released",
  year = "2025",
}) {
  return {
    fields: {
      productName,
      productLine,
      description,
      features,
      status,
      releasedDate: `${year}-09-01T00:00:00Z`,
    },
  };
}

function productMatchesQuery(product, query) {
  const tokens = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) {
    return true;
  }

  const fields = product.fields;
  const haystack = [
    fields.productName,
    fields.description,
    ...(fields.features ?? []),
    fields.productLine,
    fields.status,
    String(new Date(fields.releasedDate).getUTCFullYear()),
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

  const fuzzyWords = getFuzzySearchWords(product);
  return tokens.every((token) => tokenMatchesHaystack(token, haystack, fuzzyWords));
}

const catalog = [
  createProduct({ productName: "iPhone 16 Pro", productLine: "iPhone Pro", year: "2024" }),
  createProduct({ productName: "iPhone 17", productLine: "iPhone", year: "2025" }),
  createProduct({ productName: "MacBook Air 13-inch (M4)", productLine: "MacBook Air", year: "2025" }),
  createProduct({ productName: "MacBook Pro 14-inch (M4)", productLine: "MacBook Pro", year: "2024" }),
  createProduct({ productName: "AirPods Pro 2", productLine: "AirPods Pro", year: "2023" }),
  createProduct({ productName: "Apple Vision Pro", productLine: "Apple Vision Pro", year: "2024" }),
  createProduct({ productName: "Apple Watch Series 10", productLine: "Apple Watch Series", year: "2024" }),
  createProduct({ productName: "HomePod (2nd generation)", productLine: "HomePod", year: "2023" }),
  createProduct({ productName: "iPad (A16)", productLine: "iPad", year: "2025" }),
  createProduct({
    productName: "iPhone SE",
    productLine: "iPhone SE",
    description: "A compact phone with an A15 chip.",
    year: "2022",
  }),
  createProduct({
    productName: "iPhone 15 Plus",
    productLine: "iPhone",
    description: "Improved efficiency powered by the A16 Bionic chip.",
    year: "2023",
  }),
];

function matchingNames(query) {
  return catalog.filter((product) => productMatchesQuery(product, query)).map((product) => product.fields.productName);
}

test("Damerau-Levenshtein counts substitutions, insertions, deletions, and transpositions", () => {
  assert.equal(damerauLevenshtein("iphone", "iphone"), 0);
  assert.equal(damerauLevenshtein("ipjone", "iphone"), 1);
  assert.equal(damerauLevenshtein("macbok", "macbook"), 1);
  assert.equal(damerauLevenshtein("mcabook", "macbook"), 1);
  assert.equal(damerauLevenshtein("airpdos", "airpods"), 1);
  assert.equal(damerauLevenshtein("ipda", "ipad"), 1);
});

test("short tokens stay exact and longer tokens get a bounded fuzzy threshold", () => {
  assert.equal(getFuzzyDistanceThreshold("m4"), 0);
  assert.equal(getFuzzyDistanceThreshold("16"), 0);
  assert.equal(getFuzzyDistanceThreshold("se"), 0);
  assert.equal(getFuzzyDistanceThreshold("pro"), 0);
  assert.equal(getFuzzyDistanceThreshold("wach"), 1);
  assert.equal(getFuzzyDistanceThreshold("ipjone"), 2);
});

test("common mobile typos match the intended products", () => {
  assert.deepEqual(matchingNames("Ipjone"), ["iPhone 16 Pro", "iPhone 17", "iPhone SE", "iPhone 15 Plus"]);
  assert.deepEqual(matchingNames("macbok"), ["MacBook Air 13-inch (M4)", "MacBook Pro 14-inch (M4)"]);
  assert.deepEqual(matchingNames("mcabook"), ["MacBook Air 13-inch (M4)", "MacBook Pro 14-inch (M4)"]);
  assert.deepEqual(matchingNames("airpdos"), ["AirPods Pro 2"]);
  assert.deepEqual(matchingNames("vison pro"), ["Apple Vision Pro"]);
  assert.deepEqual(matchingNames("wach"), ["Apple Watch Series 10"]);
  assert.deepEqual(matchingNames("hompod"), ["HomePod (2nd generation)"]);
  assert.deepEqual(matchingNames("ipda"), ["iPad (A16)"]);
});

test("multi-word queries can mix fuzzy and exact tokens", () => {
  assert.deepEqual(matchingNames("ipjone 16 pro"), ["iPhone 16 Pro"]);
  assert.deepEqual(matchingNames("macbok air m4"), ["MacBook Air 13-inch (M4)"]);
});

test("short tokens and exact queries stay precise", () => {
  assert.deepEqual(matchingNames("m4"), ["MacBook Air 13-inch (M4)", "MacBook Pro 14-inch (M4)"]);
  assert.deepEqual(matchingNames("16"), ["iPhone 16 Pro"]);
  assert.deepEqual(matchingNames("iPhone"), ["iPhone 16 Pro", "iPhone 17", "iPhone SE", "iPhone 15 Plus"]);
  assert.deepEqual(matchingNames("MacBook Air"), ["MacBook Air 13-inch (M4)"]);
  assert.equal(matchingNames("m4").includes("iPhone SE"), false);
  assert.equal(matchingNames("pro").includes("iPhone 15 Plus"), false);
  assert.deepEqual(matchingNames("ipjone 16 pro"), ["iPhone 16 Pro"]);
});

test("nonsense queries do not match the catalog", () => {
  assert.deepEqual(matchingNames("zzzzzz"), []);
  assert.deepEqual(matchingNames("qwxzpt"), []);
});
