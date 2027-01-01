import assert from "node:assert/strict";
import test from "node:test";
import {
  averageCycleDays,
  buildReleaseCycleIndex,
  clusterReleaseEvents,
  filterBuyGuideGroups,
  getBuyGuideGroups,
  buildReleaseTimeline,
  formatFriendlyAge,
  formatCalendarDuration,
  formatProductReleaseAge,
  formatFriendlyCycle,
  formatBuyGuideFooter,
  formatTimingLine,
  parseCatalogDate,
  startOfUtcDay,
  getBuyWaitVerdict,
  getProductReleaseCycle,
  getVariantStem,
  getProductThumbnailUrl,
} from "../src/releaseCycle.js";

const NOW = new Date("2026-12-20T12:00:00Z");

function createProduct({
  id,
  name,
  productLine,
  status = "released",
  releasedDate,
  announcedDate,
  rumoredDate,
  generation,
  slug,
}) {
  return {
    sys: { id: id ?? slug ?? name },
    fields: {
      productName: name,
      productLine,
      status,
      releasedDate,
      announcedDate,
      rumoredDate,
      generation,
      slug: slug ?? name.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    },
  };
}

test("same-day sibling launches collapse into one release event", () => {
  const events = clusterReleaseEvents([
    createProduct({
      name: "iPhone 17 Pro",
      productLine: "iPhone Pro",
      releasedDate: "2025-09-19T00:00:00Z",
    }),
    createProduct({
      name: "iPhone 17 Pro Max",
      productLine: "iPhone Pro",
      releasedDate: "2025-09-19T00:00:00Z",
    }),
    createProduct({
      name: "MacBook Pro 14-inch (M4)",
      productLine: "MacBook Pro",
      releasedDate: "2024-11-08T00:00:00Z",
    }),
    createProduct({
      name: "MacBook Pro 16-inch (M4 Pro)",
      productLine: "MacBook Pro",
      releasedDate: "2024-11-08T00:00:00Z",
    }),
  ]);

  const iphoneEvents = clusterReleaseEvents(
    events.flatMap((event) => event.products).filter((product) => product.fields.productLine === "iPhone Pro"),
  );
  const macEvents = clusterReleaseEvents(
    events.flatMap((event) => event.products).filter((product) => product.fields.productLine === "MacBook Pro"),
  );

  assert.equal(iphoneEvents.length, 1);
  assert.equal(iphoneEvents[0].products.length, 2);
  assert.equal(macEvents.length, 1);
  assert.equal(macEvents[0].products.length, 2);
});

test("near-same-day sibling variants collapse, while unrelated nearby products stay separate", () => {
  const iphoneEvents = clusterReleaseEvents([
    createProduct({ name: "iPhone 12", productLine: "iPhone", releasedDate: "2020-10-23T00:00:00Z" }),
    createProduct({ name: "iPhone 12 mini", productLine: "iPhone", releasedDate: "2020-11-13T00:00:00Z" }),
    createProduct({ name: "iPhone 13", productLine: "iPhone", releasedDate: "2021-09-24T00:00:00Z" }),
  ]);

  assert.equal(iphoneEvents.length, 2);
  assert.equal(iphoneEvents[0].products.length, 2);
  assert.equal(iphoneEvents[0].dateValue.startsWith("2020-10-23"), true);

  const homeEvents = clusterReleaseEvents([
    createProduct({
      name: "HomePod mini 2",
      productLine: "HomePod",
      releasedDate: "2026-10-30T00:00:00Z",
      generation: 2,
    }),
    createProduct({
      name: "Apple HomeView",
      productLine: "HomePod",
      releasedDate: "2026-11-13T00:00:00Z",
      generation: 1,
    }),
  ]);

  assert.equal(homeEvents.length, 2);
  assert.equal(getVariantStem("iPhone 12 mini"), getVariantStem("iPhone 12"));
  assert.equal(getVariantStem("iPhone 17 Pro Max"), getVariantStem("iPhone 17 Pro"));
});

test("cycle averages use distinct release dates and ignore same-day duplicates", () => {
  const products = [
    createProduct({ name: "iPhone 16 Pro", productLine: "iPhone Pro", releasedDate: "2024-09-20T00:00:00Z" }),
    createProduct({ name: "iPhone 16 Pro Max", productLine: "iPhone Pro", releasedDate: "2024-09-20T00:00:00Z" }),
    createProduct({ name: "iPhone 17 Pro", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone 17 Pro Max", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone 18 Pro", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({ name: "iPhone 18 Pro Max", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
  ];

  const events = clusterReleaseEvents(products);
  assert.equal(events.length, 3);
  assert.equal(averageCycleDays(events), 364);

  const cycle = buildReleaseCycleIndex(products, NOW).get("iPhone Pro");
  assert.equal(cycle.typicalCycleDays, 364);
  assert.equal(cycle.releaseCount, 3);
  assert.equal(cycle.latestProduct.name, "iPhone 18 Pro");
  assert.equal(cycle.daysSinceRelease, 93);
});

test("primary model prefers the base sibling over Max, Plus, and larger sizes", () => {
  const cycle = buildReleaseCycleIndex(
    [
      createProduct({
        name: "Studio Display XDR",
        productLine: "Studio Display",
        releasedDate: "2026-03-11T00:00:00Z",
      }),
      createProduct({
        name: "Studio Display (2026)",
        productLine: "Studio Display",
        releasedDate: "2026-03-11T00:00:00Z",
      }),
      createProduct({
        name: "iPad Air 13-inch (M4)",
        productLine: "iPad Air",
        releasedDate: "2026-03-11T00:00:00Z",
      }),
      createProduct({
        name: "iPad Air 11-inch (M4)",
        productLine: "iPad Air",
        releasedDate: "2026-03-11T00:00:00Z",
      }),
    ],
    NOW,
  );

  assert.equal(cycle.get("Studio Display").latestProduct.name, "Studio Display (2026)");
  assert.equal(cycle.get("iPad Air").latestProduct.name, "iPad Air 11-inch (M4)");
});

test("single-release lines do not fabricate a typical cycle", () => {
  const products = [
    createProduct({ name: "iPhone Air", productLine: "iPhone Air", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({
      name: "iPhone Air 2",
      productLine: "iPhone Air",
      status: "rumored",
      releasedDate: "2027-04-15T00:00:00Z",
      rumoredDate: "2026-12-07T00:00:00Z",
    }),
  ];

  const cycle = buildReleaseCycleIndex(products, NOW).get("iPhone Air");
  assert.equal(cycle.typicalCycleDays, null);
  assert.equal(cycle.releaseCount, 1);
  assert.equal(cycle.progress.percent, null);
  assert.equal(cycle.verdict, "caution");
});

test("an undated rumor holds back only an old model with no update history", () => {
  const upcomingSuccessor = { status: "rumored", daysUntilRelease: null };
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 1428, typicalCycleDays: null, upcomingSuccessor }), "caution");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 200, typicalCycleDays: null, upcomingSuccessor }), "mid-cycle");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 400, typicalCycleDays: 900, upcomingSuccessor }), "mid-cycle");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 1428, typicalCycleDays: null }), "mid-cycle");
});

test("verdict thresholds follow cycle progress and successor timing", () => {
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 80, typicalCycleDays: 365 }), "buy");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 180, typicalCycleDays: 365 }), "mid-cycle");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 280, typicalCycleDays: 365 }), "caution");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 400, typicalCycleDays: 365 }), "wait");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 40, typicalCycleDays: null }), "buy");
  assert.equal(getBuyWaitVerdict({ daysSinceRelease: 120, typicalCycleDays: null }), "mid-cycle");
  assert.equal(
    getBuyWaitVerdict({
      daysSinceRelease: 40,
      typicalCycleDays: 365,
      upcomingSuccessor: { status: "announced", daysUntilRelease: 200 },
    }),
    "wait",
  );
  assert.equal(
    getBuyWaitVerdict({
      daysSinceRelease: 40,
      typicalCycleDays: 365,
      upcomingSuccessor: { status: "rumored", daysUntilRelease: 60 },
    }),
    "wait",
  );
  assert.equal(
    getBuyWaitVerdict({
      daysSinceRelease: 40,
      typicalCycleDays: 365,
      upcomingSuccessor: { status: "rumored", daysUntilRelease: 110 },
    }),
    "caution",
  );
});

test("superseded models point to the latest released generation", () => {
  const older = createProduct({
    name: "iPhone 17 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2025-09-19T00:00:00Z",
  });
  const latest = createProduct({
    name: "iPhone 18 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2026-09-18T00:00:00Z",
  });
  const latestSibling = createProduct({
    name: "iPhone 18 Pro Max",
    productLine: "iPhone Pro",
    releasedDate: "2026-09-18T00:00:00Z",
  });
  const products = [older, latest, latestSibling];

  const superseded = getProductReleaseCycle(older, products, NOW);
  assert.equal(superseded.kind, "superseded");
  assert.equal(superseded.verdict, "superseded");
  assert.equal(superseded.latestProduct.slug, latest.fields.slug);
  assert.equal(superseded.verdictLabel, "Newer model out");
  assert.equal(superseded.summary.text, "A newer version is already out. Check out iPhone 18 Pro instead.");
  assert.equal(superseded.summary.linkProduct.slug, latest.fields.slug);

  const current = getProductReleaseCycle(latestSibling, products, NOW);
  assert.equal(current.kind, "current");
  assert.equal(current.isLatestGeneration, true);
  assert.equal(current.verdict, "buy");
});

test("upcoming products link back to the current generation and successor rows stay connected", () => {
  const current = createProduct({
    name: "MacBook Air 13-inch (M5)",
    productLine: "MacBook Air",
    releasedDate: "2026-03-11T00:00:00Z",
  });
  const previous = createProduct({
    name: "MacBook Air 13-inch (M4)",
    productLine: "MacBook Air",
    releasedDate: "2025-03-12T00:00:00Z",
  });
  const successor = createProduct({
    name: "MacBook Air 13-inch (M6)",
    productLine: "MacBook Air",
    status: "rumored",
    releasedDate: "2027-03-15T00:00:00Z",
    rumoredDate: "2026-12-07T00:00:00Z",
  });
  const successorSibling = createProduct({
    name: "MacBook Air 15-inch (M6)",
    productLine: "MacBook Air",
    status: "rumored",
    releasedDate: "2027-03-15T00:00:00Z",
    rumoredDate: "2026-12-07T00:00:00Z",
  });
  const products = [previous, current, successor, successorSibling];

  const upcoming = getProductReleaseCycle(successor, products, NOW);
  assert.equal(upcoming.kind, "upcoming");
  assert.equal(upcoming.latestProduct.slug, current.fields.slug);
  assert.equal(upcoming.verdictLabel, "Rumored");
  assert.equal(upcoming.summary.text, "Not out yet. The current MacBook Air 13-inch (M5) came out 9 months ago.");
  assert.equal(upcoming.summary.linkProduct.slug, current.fields.slug);

  const cycle = buildReleaseCycleIndex(products, NOW).get("MacBook Air");
  assert.equal(cycle.upcomingSuccessor.slug, successor.fields.slug);
  assert.equal(cycle.upcomingSuccessor.products.length, 2);
  assert.equal(cycle.verdict, "wait");

  const currentView = getProductReleaseCycle(current, products, NOW);
  assert.equal(currentView.summary.linkProduct.slug, successor.fields.slug);
  assert.equal(currentView.verdictLabel, "Worth waiting");
  assert.match(
    currentView.summary.text,
    /MacBook Air 13-inch \(M6\) and MacBook Air 15-inch \(M6\) are rumored for March 2027/,
  );
  assert.equal(
    cycle.successorLabel,
    "Next up: MacBook Air 13-inch (M6) and MacBook Air 15-inch (M6), rumored for March 2027",
  );
});

test("friendly timing copy uses human units and yearly cycle language", () => {
  assert.equal(formatFriendlyAge(0), "today");
  assert.equal(formatFriendlyAge(1), "yesterday");
  assert.equal(formatFriendlyAge(9), "9 days ago");
  assert.equal(formatFriendlyAge(21), "3 weeks ago");
  assert.equal(formatFriendlyAge(93), "3 months ago");
  assert.equal(formatFriendlyAge(457), "15 months ago");
  assert.equal(formatFriendlyAge(1738), "5 years ago");
  assert.equal(formatFriendlyCycle(359), "usually updates about once a year");
  assert.equal(formatTimingLine(93, 359), "Came out 3 months ago · usually updates about once a year");
  assert.equal(formatTimingLine(284, null), "Came out 9 months ago · first generation, so there's no track record yet");
});

test("buy guide verdict labels stay short and friendly", () => {
  const products = [
    createProduct({ name: "iPhone 18 Pro", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({ name: "iPhone 17 Pro", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
  ];
  const cycle = buildReleaseCycleIndex(products, NOW).get("iPhone Pro");
  assert.equal(cycle.verdictLabel, "Good to buy");
  assert.equal(cycle.timingLabel, "Came out 3 months ago · usually updates about once a year");
});

test("release timeline spans release, today, and the next rumored or estimated update", () => {
  const neo = createProduct({
    name: "MacBook Neo",
    productLine: "MacBook Neo",
    releasedDate: "2026-03-11T00:00:00Z",
  });
  const neoSuccessor = createProduct({
    name: "MacBook Neo (A19 Pro)",
    productLine: "MacBook Neo",
    status: "rumored",
    releasedDate: "2027-03-15T00:00:00Z",
  });
  const neoView = getProductReleaseCycle(neo, [neo, neoSuccessor], NOW);
  assert.equal(neoView.typicalCycleDays, null);
  assert.equal(neoView.timeline.nodes.length, 3);
  assert.deepEqual(
    neoView.timeline.nodes.map((node) => node.caption),
    ["Released", "Today", "Rumored"],
  );
  assert.equal(neoView.timeline.nodes[0].dateLabel, "Mar 2026");
  assert.equal(neoView.timeline.nodes[2].dateLabel, "Mar 2027");
  assert.equal(neoView.timeline.nodes[2].detail, "MacBook Neo (A19 Pro)");
  assert.equal(neoView.timingLabel.includes("Typical cycle unavailable"), false);
  assert.match(neoView.timingLabel, /first generation, so there's no track record yet/);

  const older = createProduct({
    name: "iPhone 17 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2025-09-19T00:00:00Z",
  });
  const latest = createProduct({
    name: "iPhone 18 Pro",
    productLine: "iPhone Pro",
    releasedDate: "2026-09-18T00:00:00Z",
  });
  const superseded = getProductReleaseCycle(older, [older, latest], NOW);
  assert.deepEqual(
    superseded.timeline.nodes.map((node) => node.caption),
    ["Released", "Replaced", "Today"],
  );

  const rumored = getProductReleaseCycle(neoSuccessor, [neo, neoSuccessor], NOW);
  assert.deepEqual(
    rumored.timeline.nodes.map((node) => node.caption),
    ["Current model", "Today", "Rumored"],
  );

  const estimated = buildReleaseTimeline({
    kind: "current",
    product: latest,
    cycle: {
      latestReleaseDate: "2026-09-18T00:00:00Z",
      latestProduct: { name: "iPhone 18 Pro" },
      typicalCycleDays: 365,
      upcomingSuccessor: null,
    },
    now: NOW,
  });
  const estimatedNode = estimated.nodes.find((node) => node.caption === "Estimated");
  assert.ok(estimatedNode);
  assert.match(estimatedNode.dateLabel, /^[A-Z][a-z]{2} \d{4}$/);
});

test("iPhone Duo is tracked as its own foldable line, so base iPhone stays on the numbered models", () => {
  const products = [
    createProduct({ name: "iPhone 17", productLine: "iPhone", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({ name: "iPhone Duo", productLine: "iPhone", releasedDate: "2026-10-23T00:00:00Z" }),
    createProduct({
      name: "iPhone 18",
      productLine: "iPhone",
      status: "rumored",
      releasedDate: "2027-03-15T00:00:00Z",
    }),
  ];

  const index = buildReleaseCycleIndex(products, NOW);
  assert.equal(index.get("iPhone").latestProduct.name, "iPhone 17");
  assert.equal(index.get("iPhone").upcomingSuccessor.name, "iPhone 18");
  assert.equal(index.get("iPhone Duo").latestProduct.name, "iPhone Duo");
  assert.equal(index.get("iPhone Duo").upcomingSuccessor, null);
  assert.equal(index.get("iPhone").footerLabel, "15 months old · iPhone 18 rumored Mar 2027");
  assert.equal(
    formatBuyGuideFooter({
      daysSinceRelease: 284,
      productLine: "MacBook Air",
      upcomingSuccessor: {
        name: "MacBook Air 13-inch (M6)",
        status: "rumored",
        estimatedDate: "2027-03-15T00:00:00Z",
        products: [{ name: "MacBook Air 13-inch (M6)" }],
      },
    }),
    "9 months old · MacBook Air rumored Mar 2027",
  );
});

test("Apple Glasses stay separate from Apple Vision Pro and do not link as successor", () => {
  const vision = createProduct({
    name: "Apple Vision Pro (M5)",
    productLine: "Apple Vision Pro",
    releasedDate: "2025-10-22T00:00:00Z",
  });
  const glasses = createProduct({
    name: "Apple Glasses",
    productLine: "Apple Vision Pro",
    status: "rumored",
    releasedDate: "2027-12-15T00:00:00Z",
  });
  const products = [vision, glasses];
  const index = buildReleaseCycleIndex(products, NOW);

  assert.equal(index.get("Apple Vision Pro").latestProduct.name, "Apple Vision Pro (M5)");
  assert.equal(index.get("Apple Vision Pro").upcomingSuccessor, null);
  assert.equal(index.get("Apple Glasses").latestProduct, null);
  assert.equal(index.get("Apple Glasses").upcomingSuccessor.name, "Apple Glasses");

  const visionView = getProductReleaseCycle(vision, products, NOW);
  const glassesView = getProductReleaseCycle(glasses, products, NOW);
  assert.equal(visionView.upcomingSuccessor, null);
  assert.equal(glassesView.latestProduct, null);
  assert.match(glassesView.summary.text, /first model we're tracking in this lineup/);
});

test("HomeView, HomePod mini, and Siri Remote stay in their own sub-lines", () => {
  const products = [
    createProduct({ name: "HomePod (2nd generation)", productLine: "HomePod", releasedDate: "2023-02-03T00:00:00Z" }),
    createProduct({ name: "HomePod mini 2", productLine: "HomePod", releasedDate: "2026-10-30T00:00:00Z" }),
    createProduct({ name: "Apple HomeView", productLine: "HomePod", releasedDate: "2026-11-13T00:00:00Z" }),
    createProduct({
      name: "Apple HomeView Max",
      productLine: "HomePod",
      status: "rumored",
      releasedDate: "2027-12-15T00:00:00Z",
    }),
    createProduct({
      name: "Apple TV 4K (4th generation)",
      productLine: "Apple TV 4K",
      releasedDate: "2026-11-13T00:00:00Z",
    }),
    createProduct({
      name: "Siri Remote (3rd generation)",
      productLine: "Apple TV 4K",
      releasedDate: "2022-11-04T00:00:00Z",
    }),
  ];
  const index = buildReleaseCycleIndex(products, NOW);

  assert.equal(index.get("HomePod").latestProduct.name, "HomePod (2nd generation)");
  assert.equal(index.get("HomePod mini").latestProduct.name, "HomePod mini 2");
  assert.equal(index.get("Apple HomeView").latestProduct.name, "Apple HomeView");
  assert.equal(index.get("Apple HomeView").upcomingSuccessor.name, "Apple HomeView Max");
  assert.equal(index.get("Apple TV 4K").latestProduct.name, "Apple TV 4K (4th generation)");
  assert.equal(index.get("Siri Remote").latestProduct.name, "Siri Remote (3rd generation)");
});

test("Studio Display XDR is not treated as the next Studio Display", () => {
  const products = [
    createProduct({
      name: "Studio Display (2026)",
      productLine: "Studio Display",
      releasedDate: "2026-03-11T00:00:00Z",
    }),
    createProduct({ name: "Studio Display XDR", productLine: "Studio Display", releasedDate: "2026-03-11T00:00:00Z" }),
  ];
  const index = buildReleaseCycleIndex(products, NOW);

  assert.equal(index.get("Studio Display").latestProduct.name, "Studio Display (2026)");
  assert.equal(index.get("Studio Display XDR").latestProduct.name, "Studio Display XDR");
  assert.equal(index.get("Studio Display").upcomingSuccessor, null);
});

test("buy guide groups current sub-lines and respects product-line filters", () => {
  const products = [
    createProduct({ name: "iPhone 18 Pro", productLine: "iPhone Pro", releasedDate: "2026-09-18T00:00:00Z" }),
    createProduct({ name: "iPhone 17 Pro", productLine: "iPhone Pro", releasedDate: "2025-09-19T00:00:00Z" }),
    createProduct({
      name: "MacBook Air 13-inch (M5)",
      productLine: "MacBook Air",
      releasedDate: "2026-03-11T00:00:00Z",
    }),
    createProduct({
      name: "MacBook Air 13-inch (M6)",
      productLine: "MacBook Air",
      status: "rumored",
      releasedDate: "2027-03-15T00:00:00Z",
    }),
  ];

  const groups = getBuyGuideGroups(products, NOW);
  assert.deepEqual(
    groups.map((group) => group.label),
    ["iPhone", "Mac"],
  );
  assert.equal(groups[0].subLines[0].latestProduct.name, "iPhone 18 Pro");
  assert.equal(groups[0].iconProductLine, "iPhone");

  const filtered = filterBuyGuideGroups(
    groups,
    { query: "", statuses: [], productLines: ["MacBook Air"], years: [] },
    products,
  );
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].subLines[0].productLine, "MacBook Air");
});

test("buy guide thumbnails use the first catalog image and omit missing ones", () => {
  assert.equal(
    getProductThumbnailUrl({
      fields: { images: [{ fields: { file: { url: "//images.ctfassets.net/macbook-air.png" } } }] },
    }),
    "https://images.ctfassets.net/macbook-air.png",
  );
  assert.equal(getProductThumbnailUrl({ fields: {} }), null);
});

test("release age uses live calendar math instead of the latest model's age", () => {
  const now = new Date("2026-12-21T12:00:00Z");
  const iphone16 = createProduct({
    name: "iPhone 16",
    productLine: "iPhone",
    releasedDate: "2024-09-20T00:00:00Z",
  });
  const iphone17 = createProduct({
    name: "iPhone 17",
    productLine: "iPhone",
    releasedDate: "2025-09-19T00:00:00Z",
  });
  const cycle = getProductReleaseCycle(iphone16, [iphone16, iphone17], now);

  assert.equal(cycle.kind, "superseded");
  assert.equal(cycle.releaseAgeLabel, "2 years, 3 months");
  assert.equal(cycle.daysSinceRelease, 822);
  assert.equal(cycle.lineDaysSinceRelease, 458);
  assert.equal(formatProductReleaseAge(iphone16, now), "2 years, 3 months");
  assert.equal(formatProductReleaseAge(iphone17, now), "1 year, 3 months");
});

test("calendar duration handles leap days, month boundaries, and multiple clocks", () => {
  const sep2024 = parseCatalogDate("2024-09-20");
  assert.equal(formatCalendarDuration(sep2024, startOfUtcDay(new Date("2026-12-21T00:00:00Z"))), "2 years, 3 months");
  assert.equal(formatCalendarDuration(sep2024, startOfUtcDay(new Date("2025-12-21T00:00:00Z"))), "1 year, 3 months");
  assert.equal(formatCalendarDuration(parseCatalogDate("2024-02-29"), parseCatalogDate("2025-03-01")), "1 year");
  assert.equal(formatCalendarDuration(parseCatalogDate("2024-02-29"), parseCatalogDate("2024-03-01")), "1 day");
  assert.equal(formatCalendarDuration(parseCatalogDate("2024-02-29"), parseCatalogDate("2024-04-29")), "2 months");
  assert.equal(formatCalendarDuration(parseCatalogDate("2026-01-15"), parseCatalogDate("2026-03-15")), "2 months");
  assert.equal(formatCalendarDuration(parseCatalogDate("2026-12-21"), parseCatalogDate("2026-12-21")), "Today");
  assert.equal(formatCalendarDuration(parseCatalogDate("2026-04-01"), parseCatalogDate("2026-12-21")), "8 months");
});

test("superseded timelines point at the immediate successor and keep ordered percents", () => {
  const iphone15 = createProduct({
    name: "iPhone 15",
    productLine: "iPhone",
    releasedDate: "2023-09-22T00:00:00Z",
  });
  const iphone16 = createProduct({
    name: "iPhone 16",
    productLine: "iPhone",
    releasedDate: "2024-09-20T00:00:00Z",
  });
  const iphone17 = createProduct({
    name: "iPhone 17",
    productLine: "iPhone",
    releasedDate: "2025-09-19T00:00:00Z",
  });
  const now = new Date("2026-12-21T12:00:00Z");
  const cycle = getProductReleaseCycle(iphone15, [iphone15, iphone16, iphone17], now);
  const percents = cycle.timeline.nodes.map((node) => node.percent);

  assert.equal(cycle.timeline.nodes.find((node) => node.id === "newer-model").detail, "iPhone 16");
  assert.equal(cycle.timeline.nodes.find((node) => node.id === "newer-model").dateLabel, "Sep 2024");
  assert.deepEqual(
    cycle.timeline.nodes.map((node) => node.caption),
    ["Released", "Replaced", "Today"],
  );
  assert.ok(percents.every((percent) => percent >= 0 && percent <= 100));
  assert.ok(percents.every((percent, index) => index === 0 || percent >= percents[index - 1]));
  assert.equal(cycle.latestProduct.name, "iPhone 17");
});

test("discontinued lines get no buying advice and point to their replacement", () => {
  const se = createProduct({ name: "iPhone SE (3rd generation)", productLine: "iPhone SE", releasedDate: "2022-03-18" });
  const current = createProduct({ name: "iPhone 17e", productLine: "iPhone e", releasedDate: "2026-03-11" });
  se.fields.availability = "discontinued";
  current.fields.availability = "current";

  const products = [se, current];
  const line = buildReleaseCycleIndex(products, NOW).get("iPhone SE");
  const cycle = getProductReleaseCycle(se, products, NOW);

  for (const result of [line, cycle]) {
    assert.equal(result.verdict, "discontinued");
    assert.equal(result.verdictLabel, "");
    assert.equal(result.replacement.name, "iPhone 17e");
    assert.ok(!result.timeline.nodes.some((node) => node.id === "next"));
  }
  assert.match(line.footerLabel, /replaced by iPhone 17e$/);
  const guideLines = getBuyGuideGroups(products, NOW).flatMap((group) => group.subLines.map((item) => item.productLine));
  assert.deepEqual(guideLines, ["iPhone e"]);
  assert.equal(cycle.summary.text, "Apple no longer sells this model. Look at the iPhone 17e instead.");
});

test("list rows count the same whole months and years as the Buyer's Guide card", () => {
  const now = new Date("2026-12-27T12:00:00Z");
  const age = (latestReleaseDate) =>
    formatBuyGuideFooter({ latestReleaseDate, daysSinceRelease: 999, productLine: "iPad Air" }, now);

  assert.match(age("2026-03-11T00:00:00Z"), /^9 months old/);
  assert.match(age("2025-09-19T00:00:00Z"), /^15 months old/);
  assert.match(age("2024-05-15T00:00:00Z"), /^2 years old/);
});
