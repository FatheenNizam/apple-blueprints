import assert from "node:assert/strict";
import test from "node:test";
import {
  buildGenerationIndex,
  getComparePillLabel,
  getGenerationChipLabel,
  getGenerationLineKey,
  getGenerationNeighbors,
  getProductYear,
  getShortGenerationLabel,
} from "../src/generationLineage.js";

function createProduct({ id, name, productLine, status = "released", releasedDate, announcedDate, rumoredDate, slug }) {
  return {
    sys: { id: id ?? slug ?? name },
    fields: {
      productName: name,
      productLine,
      status,
      releasedDate,
      announcedDate,
      rumoredDate,
      slug: slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    },
  };
}

function neighbors(product, products) {
  const result = getGenerationNeighbors(product, products);
  return {
    previous: result.previous?.fields.productName ?? null,
    next: result.next?.fields.productName ?? null,
    lineKey: result.lineKey,
  };
}

test("iPhone Pro and iPhone Pro Max stay in separate generation lines", () => {
  const products = [
    createProduct({ name: "iPhone 17 Pro", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone 17 Pro Max", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone 18 Pro", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({ name: "iPhone 18 Pro Max", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
  ];

  assert.equal(getGenerationLineKey(products[2]), "iPhone Pro");
  assert.equal(getGenerationLineKey(products[3]), "iPhone Pro Max");
  assert.deepEqual(neighbors(products[2], products), {
    previous: "iPhone 17 Pro",
    next: null,
    lineKey: "iPhone Pro",
  });
  assert.deepEqual(neighbors(products[3], products), {
    previous: "iPhone 17 Pro Max",
    next: null,
    lineKey: "iPhone Pro Max",
  });
});

test("base iPhone, mini, Plus, Air, SE, e, and Duo never cross-link", () => {
  const products = [
    createProduct({ name: "iPhone 12", productLine: "iPhone", releasedDate: "2020-10-23T00:00:00Z" }),
    createProduct({ name: "iPhone 12 mini", productLine: "iPhone", releasedDate: "2020-11-13T00:00:00Z" }),
    createProduct({ name: "iPhone 13", productLine: "iPhone", releasedDate: "2021-09-24T00:00:00Z" }),
    createProduct({ name: "iPhone 13 mini", productLine: "iPhone", releasedDate: "2021-09-24T00:00:00Z" }),
    createProduct({ name: "iPhone 14 Plus", productLine: "iPhone", releasedDate: "2022-10-07T00:00:00Z" }),
    createProduct({ name: "iPhone 15 Plus", productLine: "iPhone", releasedDate: "2023-09-22T00:00:00Z" }),
    createProduct({ name: "iPhone 17", productLine: "iPhone", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone Duo", productLine: "iPhone", releasedDate: "2026-10-23T00:00:00Z" }),
    createProduct({ name: "iPhone Air", productLine: "iPhone Air", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({
      name: "iPhone Air 2",
      productLine: "iPhone Air",
      status: "rumored",
      releasedDate: "2027-04-15T00:00:00Z",
    }),
    createProduct({ name: "iPhone SE (3rd generation)", productLine: "iPhone SE", releasedDate: "2022-03-18T00:00:00Z" }),
    createProduct({ name: "iPhone 17e", productLine: "iPhone e", releasedDate: "2026-03-11T00:00:00Z" }),
  ];

  assert.equal(neighbors(products[2], products).previous, "iPhone 12");
  assert.equal(neighbors(products[3], products).previous, "iPhone 12 mini");
  assert.equal(neighbors(products[3], products).next, null);
  assert.equal(neighbors(products[5], products).previous, "iPhone 14 Plus");
  assert.equal(neighbors(products[6], products).next, null);
  assert.equal(neighbors(products[7], products).previous, null);
  assert.equal(neighbors(products[7], products).next, null);
  assert.equal(neighbors(products[8], products).next, "iPhone Air 2");
  assert.equal(neighbors(products[10], products).previous, null);
  assert.equal(neighbors(products[11], products).previous, null);
});

test("MacBook Air and MacBook Pro sizes stay in distinct chronological lines", () => {
  const products = [
    createProduct({ name: "MacBook Air (M2)", productLine: "MacBook Air", releasedDate: "2022-07-15T00:00:00Z" }),
    createProduct({ name: "MacBook Air 15-inch (M2)", productLine: "MacBook Air", releasedDate: "2023-06-13T00:00:00Z" }),
    createProduct({ name: "MacBook Air 13-inch (M3)", productLine: "MacBook Air", releasedDate: "2024-03-08T00:00:00Z" }),
    createProduct({ name: "MacBook Air 15-inch (M3)", productLine: "MacBook Air", releasedDate: "2024-03-08T00:00:00Z" }),
    createProduct({
      name: "MacBook Pro 13-inch (M2)",
      productLine: "MacBook Pro",
      releasedDate: "2022-06-24T00:00:00Z",
    }),
    createProduct({
      name: "MacBook Pro 14-inch (M3 / M3 Pro / M3 Max)",
      productLine: "MacBook Pro",
      releasedDate: "2023-11-07T00:00:00Z",
    }),
    createProduct({
      name: "MacBook Pro 16-inch (M3 Pro / M3 Max)",
      productLine: "MacBook Pro",
      releasedDate: "2023-11-07T00:00:00Z",
    }),
    createProduct({ name: "MacBook Pro 14-inch (M4)", productLine: "MacBook Pro", releasedDate: "2024-11-08T00:00:00Z" }),
    createProduct({
      name: "MacBook Pro 14-inch (M4 Pro)",
      productLine: "MacBook Pro",
      releasedDate: "2024-11-08T00:00:00Z",
    }),
    createProduct({ name: "MacBook Pro 14-inch (M5)", productLine: "MacBook Pro", releasedDate: "2025-10-22T00:00:00Z" }),
    createProduct({
      name: "MacBook Pro 14-inch (M5 Pro / M5 Max)",
      productLine: "MacBook Pro",
      releasedDate: "2026-03-10T00:00:00Z",
    }),
  ];

  assert.equal(getGenerationLineKey(products[0]), "MacBook Air 13-inch");
  assert.equal(neighbors(products[2], products).previous, "MacBook Air (M2)");
  assert.equal(neighbors(products[3], products).previous, "MacBook Air 15-inch (M2)");
  assert.equal(neighbors(products[4], products).next, null);
  assert.equal(neighbors(products[7], products).previous, "MacBook Pro 14-inch (M3 / M3 Pro / M3 Max)");
  assert.equal(neighbors(products[7], products).next, "MacBook Pro 14-inch (M5)");
  assert.equal(neighbors(products[8], products).next, "MacBook Pro 14-inch (M5)");
  assert.equal(neighbors(products[9], products).next, "MacBook Pro 14-inch (M5 Pro / M5 Max)");
  assert.equal(neighbors(products[6], products).previous, null);
});

test("iPad Pro 12.9-inch continues as the 13-inch line, while 11-inch stays separate", () => {
  const products = [
    createProduct({
      name: "iPad Pro 11-inch (M2)",
      productLine: "iPad Pro",
      releasedDate: "2022-10-26T00:00:00Z",
    }),
    createProduct({
      name: "iPad Pro 12.9-inch (M2)",
      productLine: "iPad Pro",
      releasedDate: "2022-10-26T00:00:00Z",
    }),
    createProduct({
      name: "iPad Pro 11-inch (M4)",
      productLine: "iPad Pro",
      releasedDate: "2024-05-15T00:00:00Z",
    }),
    createProduct({
      name: "iPad Pro 13-inch (M4)",
      productLine: "iPad Pro",
      releasedDate: "2024-05-15T00:00:00Z",
    }),
    createProduct({ name: "iPad Air (M1)", productLine: "iPad Air", releasedDate: "2022-03-18T00:00:00Z" }),
    createProduct({ name: "iPad Air 11-inch (M2)", productLine: "iPad Air", releasedDate: "2024-05-15T00:00:00Z" }),
    createProduct({ name: "iPad Air 13-inch (M2)", productLine: "iPad Air", releasedDate: "2024-05-15T00:00:00Z" }),
    createProduct({ name: "iPad mini (A17 Pro)", productLine: "iPad mini", releasedDate: "2024-10-23T00:00:00Z" }),
  ];

  assert.equal(getGenerationLineKey(products[1]), "iPad Pro 13-inch");
  assert.equal(neighbors(products[2], products).previous, "iPad Pro 11-inch (M2)");
  assert.equal(neighbors(products[3], products).previous, "iPad Pro 12.9-inch (M2)");
  assert.equal(neighbors(products[5], products).previous, "iPad Air (M1)");
  assert.equal(neighbors(products[6], products).previous, null);
  assert.equal(neighbors(products[7], products).previous, null);
});

test("Apple Watch and AirPods families never link across sibling lines", () => {
  const products = [
    createProduct({ name: "Apple Watch Series 11", productLine: "Apple Watch Series", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "Apple Watch Series 12", productLine: "Apple Watch Series", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({ name: "Apple Watch Ultra 3", productLine: "Apple Watch Ultra", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "Apple Watch Ultra 4", productLine: "Apple Watch Ultra", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({
      name: "Apple Watch SE (3rd generation)",
      productLine: "Apple Watch SE",
      releasedDate: "2025-09-19T00:00:00Z",
    }),
    createProduct({ name: "AirPods 4", productLine: "AirPods", releasedDate: "2024-09-20T00:00:00Z" }),
    createProduct({ name: "AirPods 5", productLine: "AirPods", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({
      name: "AirPods Pro (3rd generation)",
      productLine: "AirPods Pro",
      releasedDate: "2025-09-19T00:00:00Z",
    }),
    createProduct({ name: "AirPods Max 2", productLine: "AirPods Max", releasedDate: "2026-04-01T00:00:00Z" }),
  ];

  assert.equal(neighbors(products[1], products).previous, "Apple Watch Series 11");
  assert.equal(neighbors(products[3], products).previous, "Apple Watch Ultra 3");
  assert.equal(neighbors(products[4], products).previous, null);
  assert.equal(neighbors(products[6], products).previous, "AirPods 4");
  assert.equal(neighbors(products[7], products).next, null);
  assert.equal(neighbors(products[8], products).previous, null);
});

test("same-date variants are ordered deterministically and skipped as generations", () => {
  const products = [
    createProduct({
      name: "MacBook Pro 14-inch (M4 Pro)",
      productLine: "MacBook Pro",
      releasedDate: "2024-11-08T00:00:00Z",
      slug: "macbook-pro-14-inch-m4-pro",
    }),
    createProduct({
      name: "MacBook Pro 14-inch (M4)",
      productLine: "MacBook Pro",
      releasedDate: "2024-11-08T00:00:00Z",
      slug: "macbook-pro-14-inch-m4",
    }),
    createProduct({
      name: "MacBook Pro 14-inch (M5)",
      productLine: "MacBook Pro",
      releasedDate: "2025-10-22T00:00:00Z",
    }),
  ];

  const index = buildGenerationIndex(products);
  assert.deepEqual(
    index.get("MacBook Pro 14-inch").products.map((product) => product.fields.productName),
    ["MacBook Pro 14-inch (M4 Pro)", "MacBook Pro 14-inch (M4)", "MacBook Pro 14-inch (M5)"],
  );
  assert.equal(neighbors(products[1], products).next, "MacBook Pro 14-inch (M5)");
  assert.equal(neighbors(products[0], products).next, "MacBook Pro 14-inch (M5)");
  assert.equal(neighbors(products[1], products).previous, null);
});

test("standalone products omit generation neighbors and years come from catalog dates", () => {
  const cloth = createProduct({
    name: "Apple Polishing Cloth",
    productLine: "Accessory",
    releasedDate: "2021-10-18T00:00:00Z",
  });
  const glasses = createProduct({
    name: "Apple Glasses",
    productLine: "Apple Vision Pro",
    status: "rumored",
    releasedDate: "2027-12-15T00:00:00Z",
  });
  const products = [cloth, glasses];

  assert.deepEqual(neighbors(cloth, products), { previous: null, next: null, lineKey: "Accessory" });
  assert.deepEqual(neighbors(glasses, products), { previous: null, next: null, lineKey: "Apple Glasses" });
  assert.equal(getProductYear(cloth), "2021");
  assert.equal(getProductYear(glasses), "2027");
});

test("unrelated nearby products never become generation neighbors", () => {
  const products = [
    createProduct({ name: "HomePod mini 2", productLine: "HomePod", releasedDate: "2026-10-30T00:00:00Z" }),
    createProduct({ name: "Apple HomeView", productLine: "HomePod", releasedDate: "2026-11-13T00:00:00Z" }),
    createProduct({
      name: "Apple HomeView Max",
      productLine: "HomePod",
      status: "rumored",
      releasedDate: "2027-12-15T00:00:00Z",
    }),
    createProduct({ name: "Studio Display (2026)", productLine: "Studio Display", releasedDate: "2026-03-11T00:00:00Z" }),
    createProduct({ name: "Studio Display XDR", productLine: "Studio Display", releasedDate: "2026-03-11T00:00:00Z" }),
  ];

  assert.equal(neighbors(products[0], products).next, null);
  assert.equal(neighbors(products[1], products).next, null);
  assert.equal(neighbors(products[2], products).previous, null);
  assert.equal(neighbors(products[3], products).next, null);
  assert.equal(neighbors(products[4], products).previous, null);
});

test("compare pills shorten repeated long product-line prefixes and keep short iPhone names", () => {
  const airNames = [
    "MacBook Air 13-inch (M4)",
    "MacBook Air 13-inch (M5)",
    "MacBook Air 13-inch (M6)",
  ];
  assert.equal(getShortGenerationLabel("MacBook Air 13-inch (M6)", airNames), "M6");
  assert.equal(getShortGenerationLabel("MacBook Air (M2)", ["MacBook Air (M2)", "MacBook Air 13-inch (M3)"]), "M2");
  assert.equal(getShortGenerationLabel("MacBook Pro 14-inch (M5)", ["MacBook Pro 14-inch (M4)", "MacBook Pro 14-inch (M5)"]), "M5");
  assert.equal(getShortGenerationLabel("iPad Pro 13-inch (M4)", ["iPad Pro 13-inch (M4)", "iPad Pro 13-inch (M5)"]), "M4");
  assert.equal(getShortGenerationLabel("iPhone 17 Pro", ["iPhone 16 Pro", "iPhone 17 Pro"]), "17 Pro");
  assert.equal(getGenerationChipLabel("MacBook Air 13-inch (M6)"), "M6");
  assert.equal(
    getComparePillLabel(
      { fields: { productName: "MacBook Air 13-inch (M6)", releasedDate: "2027-03-01T00:00:00Z" } },
      airNames,
    ),
    "2027 · M6",
  );
});
