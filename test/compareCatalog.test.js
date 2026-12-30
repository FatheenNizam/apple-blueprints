import assert from "node:assert/strict";
import test from "node:test";
import {
  buildComparePath,
  buildCompareProductModel,
  buildCompareRows,
  getCompareDefaultSlotCount,
  getCompareShareUrl,
  fitCompareSlugsToCount,
  getQualifyingCompareDeal,
  getDefaultCompareSlugs,
  getComparePickerGroups,
  getSuggestedCompareProducts,
  isComparePresetActive,
  normalizeCompareSlugs,
  parseCompareProductSlugs,
  readCompareIsMobileViewport,
  replaceCompareSlug,
  resolveComparePresets,
  serializeCompareSearch,
} from "../src/compareCatalog.js";

const NOW = new Date("2026-12-21T12:00:00Z");

function product(fields, id = fields.slug) {
  return { sys: { id }, fields };
}

const catalog = [
  product({
    slug: "iphone-17",
    productName: "iPhone 17",
    productLine: "iPhone",
    status: "released",
    availability: "current",
    releasedDate: "2025-09-19",
    announcedDate: "2025-09-09",
    currentPriceUsd: 929,
    description: "The latest numbered iPhone.",
    features: ["A19 chip", "Camera Control"],
    sources: [{ fields: { title: "Apple - iPhone 17", url: "https://www.apple.com/iphone-17/" } }],
  }),
  product({
    slug: "iphone-16",
    productName: "iPhone 16",
    productLine: "iPhone",
    status: "released",
    availability: "current",
    releasedDate: "2024-09-20",
    announcedDate: "2024-09-09",
    currentPriceUsd: 829,
    description: "The previous numbered iPhone.",
    features: ["A18 chip"],
  }),
  product({
    slug: "iphone-air",
    productName: "iPhone Air",
    productLine: "iPhone Air",
    status: "released",
    availability: "current",
    releasedDate: "2025-09-19",
    currentPriceUsd: 999,
    description: "The thin iPhone.",
    features: ["Titanium frame"],
  }),
  product({
    slug: "iphone-duo",
    productName: "iPhone Duo",
    productLine: "iPhone",
    status: "released",
    availability: "current",
    releasedDate: "2026-10-23",
    currentPriceUsd: 1999,
    description: "A foldable iPhone.",
    generation: 1,
  }),
  product({
    slug: "macbook-air-13-inch-m5",
    productName: "MacBook Air 13-inch (M5)",
    productLine: "MacBook Air",
    status: "released",
    availability: "current",
    releasedDate: "2026-03-11",
    currentPriceUsd: 1299,
    description: "The latest MacBook Air.",
  }),
  product({
    slug: "macbook-air-15-inch-m5",
    productName: "MacBook Air 15-inch (M5)",
    productLine: "MacBook Air",
    status: "released",
    availability: "current",
    releasedDate: "2026-03-11",
    currentPriceUsd: 1499,
    description: "The latest 15-inch MacBook Air.",
  }),
  product({
    slug: "macbook-pro-14-inch-m6",
    productName: "MacBook Pro 14-inch (M6)",
    productLine: "MacBook Pro",
    status: "released",
    availability: "current",
    releasedDate: "2026-11-06",
    currentPriceUsd: 1999,
    description: "The latest MacBook Pro.",
  }),
  product({
    slug: "macbook-pro-14-inch-proled-xdr",
    productName: "MacBook Pro 14-inch (PROLED XDR)",
    productLine: "MacBook Pro",
    status: "released",
    availability: "current",
    releasedDate: "2026-11-06",
    currentPriceUsd: 2499,
    description: "The XDR MacBook Pro.",
  }),
  product({
    slug: "ipad-air-11-inch-m4",
    productName: "iPad Air 11-inch (M4)",
    productLine: "iPad Air",
    status: "released",
    availability: "current",
    releasedDate: "2026-03-11",
    currentPriceUsd: 599,
    description: "The latest iPad Air.",
  }),
  product({
    slug: "ipad-pro-11-inch-m5",
    productName: "iPad Pro 11-inch (M5)",
    productLine: "iPad Pro",
    status: "released",
    availability: "current",
    releasedDate: "2025-10-22",
    currentPriceUsd: 999,
    description: "The latest iPad Pro.",
  }),
  product({
    slug: "ipad-a16",
    productName: "iPad (A16)",
    productLine: "iPad",
    status: "released",
    availability: "current",
    releasedDate: "2025-03-12",
    currentPriceUsd: 349,
    description: "The latest iPad.",
  }),
  product({
    slug: "apple-watch-series-12",
    productName: "Apple Watch Series 12",
    productLine: "Apple Watch Series",
    status: "released",
    availability: "current",
    releasedDate: "2026-09-18",
    currentPriceUsd: 399,
    description: "The latest Apple Watch.",
  }),
  product({
    slug: "apple-watch-ultra-4",
    productName: "Apple Watch Ultra 4",
    productLine: "Apple Watch Ultra",
    status: "released",
    availability: "current",
    releasedDate: "2026-09-18",
    currentPriceUsd: 799,
    description: "The latest Apple Watch Ultra.",
  }),
  product({
    slug: "apple-watch-se-3rd-generation",
    productName: "Apple Watch SE (3rd generation)",
    productLine: "Apple Watch SE",
    status: "released",
    availability: "current",
    releasedDate: "2025-09-19",
    currentPriceUsd: 249,
    description: "The latest Apple Watch SE.",
  }),
  product({
    slug: "airpods-5",
    productName: "AirPods 5",
    productLine: "AirPods",
    status: "released",
    availability: "current",
    releasedDate: "2026-09-18",
    currentPriceUsd: 129,
    description: "The latest AirPods.",
  }),
  product({
    slug: "airpods-pro-3rd-generation",
    productName: "AirPods Pro (3rd generation)",
    productLine: "AirPods Pro",
    status: "released",
    availability: "current",
    releasedDate: "2025-09-19",
    currentPriceUsd: 249,
    description: "The latest AirPods Pro.",
  }),
  product({
    slug: "airpods-max-2",
    productName: "AirPods Max 2",
    productLine: "AirPods Max",
    status: "released",
    availability: "current",
    releasedDate: "2026-04-01",
    currentPriceUsd: 549,
    description: "The latest AirPods Max.",
  }),
  product({
    slug: "iphone-15",
    productName: "iPhone 15",
    productLine: "iPhone",
    status: "released",
    availability: "discontinued",
    releasedDate: "2023-09-22",
    launchPriceUsd: 829,
    description: "The iPhone before iPhone 16.",
  }),
  product({
    slug: "iphone-13",
    productName: "iPhone 13",
    productLine: "iPhone",
    status: "released",
    availability: "discontinued",
    releasedDate: "2021-09-24",
    launchPriceUsd: 829,
    description: "A discontinued iPhone.",
  }),
  product({
    slug: "iphone-18",
    productName: "iPhone 18",
    productLine: "iPhone",
    status: "rumored",
    rumoredDate: "2027-03-15",
    description: "A rumored iPhone.",
  }),
];

test("query parsing keeps unique slugs and caps the comparison at three products", () => {
  assert.deepEqual(parseCompareProductSlugs("?products=iphone-17,iphone-16"), ["iphone-17", "iphone-16"]);
  assert.deepEqual(parseCompareProductSlugs("products=iPhone-17,iphone-17,iphone-air,iphone-16,iphone-13"), [
    "iphone-17",
    "iphone-air",
    "iphone-16",
  ]);
  assert.deepEqual(normalizeCompareSlugs(["iphone-17", "iphone-17", "", "iphone-16"]), ["iphone-17", "iphone-16"]);
  assert.equal(serializeCompareSearch(["iphone-17", "iphone-16"]), "?products=iphone-17,iphone-16");
  assert.equal(buildComparePath(["iphone-17"]), "/compare?products=iphone-17");
  assert.equal(
    getCompareShareUrl(["iphone-17", "iphone-air"], "https://appleblueprints.com"),
    "https://appleblueprints.com/compare?products=iphone-17,iphone-air",
  );
});

test("duplicate slug handling swaps products so a hidden third column stays unique", () => {
  assert.deepEqual(replaceCompareSlug(["iphone-17", ""], 1, "iphone-17", 2), ["iphone-17"]);
  assert.deepEqual(replaceCompareSlug(["iphone-17", "iphone-16"], 1, "iphone-air", 2), ["iphone-17", "iphone-air"]);
  assert.deepEqual(replaceCompareSlug(["iphone-17", "iphone-16"], 1, "iphone-17", 2), ["iphone-16", "iphone-17"]);
  assert.deepEqual(replaceCompareSlug(["iphone-17", "iphone-air", "iphone-16"], 0, "iphone-16", 2), [
    "iphone-16",
    "iphone-air",
    "iphone-17",
  ]);
  assert.deepEqual(replaceCompareSlug(["iphone-17", "iphone-air", "iphone-16"], 1, "iphone-16", 2), [
    "iphone-17",
    "iphone-16",
    "iphone-air",
  ]);
  assert.deepEqual(replaceCompareSlug(["iphone-17", "iphone-air", "iphone-16"], 0, "iphone-air", 3), [
    "iphone-air",
    "iphone-17",
    "iphone-16",
  ]);
});

test("presets resolve against the live catalog and skip missing products", () => {
  const presets = resolveComparePresets(catalog);
  assert.deepEqual(
    presets.map((preset) => preset.id),
    ["iphones", "macbooks", "ipads", "apple-watch", "airpods"],
  );
  assert.deepEqual(
    presets.map((preset) => preset.label),
    ["iPhones", "MacBooks", "iPads", "Apple Watch", "AirPods"],
  );
  assert.deepEqual(presets[0].slugs, ["iphone-17", "iphone-air", "iphone-16"]);
  assert.deepEqual(presets[1].slugs, ["macbook-air-13-inch-m5", "macbook-air-15-inch-m5", "macbook-pro-14-inch-m6"]);
  assert.deepEqual(presets[2].slugs, ["ipad-air-11-inch-m4", "ipad-pro-11-inch-m5", "ipad-a16"]);
  assert.deepEqual(presets[3].slugs, ["apple-watch-series-12", "apple-watch-ultra-4", "apple-watch-se-3rd-generation"]);
  assert.deepEqual(presets[4].slugs, ["airpods-5", "airpods-pro-3rd-generation", "airpods-max-2"]);
  assert.deepEqual(getDefaultCompareSlugs(catalog), ["iphone-17", "iphone-air"]);
  assert.deepEqual(getDefaultCompareSlugs(catalog, { count: 2 }), ["iphone-17", "iphone-air"]);
  assert.deepEqual(getDefaultCompareSlugs(catalog, { count: 3 }), ["iphone-17", "iphone-air", "iphone-16"]);
  assert.equal(
    resolveComparePresets(catalog.filter((item) => item.fields.slug !== "iphone-air")).some(
      (preset) => preset.id === "iphones",
    ),
    false,
  );
  assert.equal(isComparePresetActive(presets[0].slugs, ["iphone-17", "iphone-air", "iphone-16"], 3), true);
  assert.equal(isComparePresetActive(presets[0].slugs, ["iphone-17", "iphone-air"], 2), true);
  assert.equal(isComparePresetActive(presets[0].slugs, ["iphone-17", "iphone-16"], 2), false);
});

test("responsive defaults keep the first two products on mobile and the full iPhone lineup on desktop", () => {
  assert.equal(getCompareDefaultSlotCount(true), 2);
  assert.equal(getCompareDefaultSlotCount(false), 3);
  assert.equal(
    readCompareIsMobileViewport({
      matchMedia: (query) => ({ matches: query === "(max-width: 767px)" }),
    }),
    true,
  );
  assert.equal(
    readCompareIsMobileViewport({
      matchMedia: () => ({ matches: false }),
    }),
    false,
  );
  assert.equal(readCompareIsMobileViewport({ innerWidth: 390 }), true);
  assert.equal(readCompareIsMobileViewport({ innerWidth: 1440 }), false);

  const withoutAir = catalog.filter((item) => item.fields.slug !== "iphone-air");
  assert.deepEqual(getDefaultCompareSlugs(withoutAir, { count: 3 }), [
    "macbook-air-13-inch-m5",
    "macbook-air-15-inch-m5",
    "macbook-pro-14-inch-m6",
  ]);
});

test("viewport fitting always returns exactly two or three distinct products", () => {
  assert.deepEqual(fitCompareSlugsToCount(catalog, [], 2), ["iphone-17", "iphone-air"]);
  assert.deepEqual(fitCompareSlugsToCount(catalog, [], 3), ["iphone-17", "iphone-air", "iphone-16"]);
  assert.deepEqual(fitCompareSlugsToCount(catalog, ["iphone-17", "iphone-16"], 2), ["iphone-17", "iphone-16"]);
  assert.deepEqual(fitCompareSlugsToCount(catalog, ["iphone-17", "iphone-16"], 3), ["iphone-17", "iphone-16", "iphone-air"]);
  assert.deepEqual(fitCompareSlugsToCount(catalog, ["iphone-17", "iphone-16", "iphone-air"], 2), [
    "iphone-17",
    "iphone-16",
    "iphone-air",
  ]);
  assert.equal(fitCompareSlugsToCount(catalog, ["iphone-17"], 3).length, 3);
  assert.equal(new Set(fitCompareSlugsToCount(catalog, ["macbook-air-13-inch-m5", "macbook-pro-14-inch-m6"], 3)).size, 3);
});

test("three-product selections stay intact when the visible column count drops to two", () => {
  const macbooks = ["macbook-air-13-inch-m5", "macbook-air-15-inch-m5", "macbook-pro-14-inch-m6"];
  const ipads = ["ipad-air-11-inch-m4", "ipad-pro-11-inch-m5", "ipad-a16"];
  const custom = ["iphone-17", "iphone-16", "iphone-air"];

  assert.deepEqual(fitCompareSlugsToCount(catalog, macbooks, 2), macbooks);
  assert.deepEqual(fitCompareSlugsToCount(catalog, macbooks, 3), macbooks);
  assert.deepEqual(fitCompareSlugsToCount(catalog, ipads, 2), ipads);
  assert.deepEqual(fitCompareSlugsToCount(catalog, custom, 2), custom);
  assert.deepEqual(fitCompareSlugsToCount(catalog, custom.slice(0, 2), 3), ["iphone-17", "iphone-16", "iphone-air"]);
  assert.equal(isComparePresetActive(macbooks, fitCompareSlugsToCount(catalog, macbooks, 2), 2), true);
  assert.equal(isComparePresetActive(macbooks, fitCompareSlugsToCount(catalog, macbooks, 2), 3), true);
  assert.equal(isComparePresetActive(ipads, fitCompareSlugsToCount(catalog, ipads, 2), 3), true);
});

test("iPhone lineup falls back to the latest numbered models when iPhone 17 is missing", () => {
  const withoutNamed = catalog.filter((item) => item.fields.slug !== "iphone-17");
  const preset = resolveComparePresets(withoutNamed).find((item) => item.id === "iphones");
  assert.deepEqual(preset.slugs, ["iphone-16", "iphone-air", "iphone-15"]);
});

test("comparison models reuse paired pills, unlocked USD prices, and release cycle verdicts", () => {
  const latest = buildCompareProductModel(catalog[0], catalog, NOW);
  const older = buildCompareProductModel(catalog[1], catalog, NOW);
  const discontinued = buildCompareProductModel(
    catalog.find((item) => item.fields.slug === "iphone-13"),
    catalog,
    NOW,
  );
  const rumored = buildCompareProductModel(
    catalog.find((item) => item.fields.slug === "iphone-18"),
    catalog,
    NOW,
  );

  assert.equal(latest.priceLabel, "From $929");
  assert.equal(older.priceLabel, "From $829");
  assert.equal(discontinued.priceLabel, "Launch price: $829");
  assert.equal(rumored.priceLabel, "");
  assert.equal(latest.badge.label, "Available · Latest model");
  assert.equal(older.badge.label, "Available · Older gen");
  assert.equal(discontinued.badge.label, "Discontinued");
  assert.equal(rumored.badge.label, "Rumored");
  assert.equal(latest.releaseAgeLabel, "1 year, 3 months");
  assert.equal(rumored.releaseAgeLabel, "Rumored");
  assert.equal(latest.announcedDateLabel, "September 9, 2025");
  assert.ok(latest.verdictLabel);
  assert.equal(latest.sources[0].url, "https://www.apple.com/iphone-17/");
  const withImageSource = buildCompareProductModel(
    {
      ...catalog[0],
      fields: {
        ...catalog[0].fields,
        images: [{ fields: { description: "https://images.macrumors.com/iphone-17.png" } }],
      },
    },
    catalog,
    NOW,
  );
  assert.equal(withImageSource.sources.at(-1).publisher, "Image source");

  const rows = buildCompareRows([latest, rumored]);
  assert.deepEqual(
    rows.map((row) => row.id),
    ["buyers-guide", "chip", "display", "camera", "battery", "storage", "connectivity", "design", "biometrics", "features", "sources"],
  );
  assert.equal(latest.specs.chip.includes("A19"), true);
  assert.equal(rumored.specs.chip, undefined);
});

test("compare rows omit empty spec sections and keep a dash for missing cells", () => {
  const airpods = buildCompareProductModel(
    {
      sys: { id: "airpods-5" },
      fields: {
        slug: "airpods-5",
        productName: "AirPods 5",
        productLine: "AirPods",
        status: "released",
        availability: "current",
        releasedDate: "2026-09-18",
        currentPriceUsd: 129,
        features: ["Active Noise Cancellation"],
      },
    },
    catalog,
    NOW,
  );
  const olderAirpods = buildCompareProductModel(
    {
      sys: { id: "airpods-4" },
      fields: {
        slug: "airpods-4",
        productName: "AirPods 4",
        productLine: "AirPods",
        status: "released",
        availability: "current",
        releasedDate: "2024-09-20",
        currentPriceUsd: 129,
        features: ["Personalized Spatial Audio"],
      },
    },
    catalog,
    NOW,
  );
  const unknown = buildCompareProductModel(
    {
      sys: { id: "mystery-device" },
      fields: {
        slug: "mystery-device",
        productName: "Mystery Device",
        productLine: "Accessory",
        status: "released",
        availability: "current",
        releasedDate: "2026-01-01",
        features: ["Fallback highlight"],
      },
    },
    catalog,
    NOW,
  );

  assert.deepEqual(
    buildCompareRows([airpods, olderAirpods]).map((row) => row.id),
    ["buyers-guide", "chip", "battery", "connectivity", "design", "audio", "features"],
  );
  assert.equal(airpods.specs.camera, undefined);
  assert.equal(airpods.specs.health, undefined);
  assert.deepEqual(
    buildCompareRows([unknown]).map((row) => row.id),
    ["buyers-guide", "features"],
  );
  assert.deepEqual(unknown.specs, {});
});

test("qualifying refurbished deals must be active, in stock, and below the catalog starting price", () => {
  const product = {
    fields: {
      slug: "macbook-air-13-inch-m5",
      startingPrice: 1299,
      currentPriceUsd: 1299,
    },
  };
  const deals = [
    { productSlug: "macbook-air-13-inch-m5", region: "US", status: "active", inStock: true, currentPrice: 1099 },
    { productSlug: "macbook-air-13-inch-m5", region: "US", status: "active", inStock: true, currentPrice: 1399 },
    { productSlug: "macbook-air-13-inch-m5", region: "US", status: "expired", inStock: true, currentPrice: 999 },
    { productSlug: "macbook-air-13-inch-m5", region: "US", status: "active", inStock: false, currentPrice: 899 },
  ];

  const deal = getQualifyingCompareDeal(product, deals);
  assert.equal(deal.price, 1099);
  assert.equal(deal.savings, null);
  // The saving comes from the listing's own checked price; without one, none is claimed.
  const own = { ...deals[0], region: "US", currency: "USD", referencePrice: 1179 };
  const checked = { referencePriceSource: "apple-refurbished-original", verifiedAt: "2026-12-30T12:00:00Z" };
  assert.equal(getQualifyingCompareDeal(product, [{ ...own, ...checked }]).savings, 80);
  assert.equal(getQualifyingCompareDeal(product, [own]).savings, null);
  assert.equal(deal.href, "/deals");
  assert.equal(getQualifyingCompareDeal(product, deals.slice(1)), null);
});

test("same-line suggestions prefer neighboring generations", () => {
  const suggestions = getSuggestedCompareProducts(catalog[0], catalog, { excludeSlugs: ["iphone-17"] });
  assert.equal(suggestions[0].fields.slug, "iphone-16");
});

test("picker search ignores punctuation and can filter by category", () => {
  const groups = getComparePickerGroups(catalog, {
    query: "MacBook Pro 14-inch (M6)",
    categoryId: "mac",
    excludeSlugs: ["iphone-17"],
  });
  assert.deepEqual(
    groups.flatMap((group) => group.products.map((product) => product.fields.slug)),
    ["macbook-pro-14-inch-m6"],
  );
});
