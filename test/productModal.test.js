import assert from "node:assert/strict";
import test from "node:test";
import {
  formatElapsedDuration,
  formatProductHeroDate,
  formatProductHeroDateLabel,
  formatSourcesCountLabel,
  getBuyerGuideHeading,
  getModalSourceEntries,
  getProductHeroDatePrefix,
  getProductShareUrl,
  getExploreCardPills,
  getBuyGuideCardPills,
  getProductModalStatusPill,
  getProductStatusLabel,
  parseSourceEntry,
  shouldShowReleaseCycleCard,
} from "../src/productModal.js";
import { getFeatureIconId } from "../src/featureIcons.js";

test("product modal shows one status pill", () => {
  assert.deepEqual(getProductModalStatusPill("released", "current"), {
    label: "Available · Latest model",
    tone: "current",
    dot: true,
    field: "availability",
    pills: [
      { label: "Available", tone: "current", dot: true, field: "availability", prefix: "Availability: " },
      { label: "Latest model", tone: "latest", dot: false, field: "generation", prefix: "Generation: " },
    ],
  });
  assert.deepEqual(getProductModalStatusPill("released", "current", { isLatestGeneration: true }), {
    label: "Available · Latest model",
    tone: "current",
    dot: true,
    field: "availability",
    pills: [
      { label: "Available", tone: "current", dot: true, field: "availability", prefix: "Availability: " },
      { label: "Latest model", tone: "latest", dot: false, field: "generation", prefix: "Generation: " },
    ],
  });
  assert.deepEqual(
    getProductModalStatusPill("released", "current", { isSuperseded: true, isLatestGeneration: false }),
    {
      label: "Available · Older gen",
      tone: "older-gen",
      dot: true,
      field: "availability",
      pills: [
        { label: "Available", tone: "current", dot: true, field: "availability", prefix: "Availability: " },
        { label: "Older gen", tone: "older-gen", dot: false, field: "generation", prefix: "Generation: " },
      ],
    },
  );
  assert.deepEqual(getProductModalStatusPill("released", "discontinued"), {
    label: "Discontinued",
    tone: "discontinued",
    dot: false,
    field: "availability",
    prefix: "Availability: ",
    pills: [
      { label: "Discontinued", tone: "discontinued", dot: false, field: "availability", prefix: "Availability: " },
    ],
  });
  assert.deepEqual(
    getProductModalStatusPill("released", "discontinued", { isSuperseded: true, isLatestGeneration: false }),
    {
      label: "Discontinued",
      tone: "discontinued",
      dot: false,
      field: "availability",
      prefix: "Availability: ",
      pills: [
        { label: "Discontinued", tone: "discontinued", dot: false, field: "availability", prefix: "Availability: " },
      ],
    },
  );
  assert.deepEqual(getProductModalStatusPill("released", null), {
    label: "Released",
    tone: "released",
    dot: true,
    field: "status",
    pills: null,
  });
  assert.deepEqual(getProductModalStatusPill("released"), {
    label: "Released",
    tone: "released",
    dot: true,
    field: "status",
    pills: null,
  });
  assert.deepEqual(getProductModalStatusPill("rumored", null), {
    label: "Rumored",
    tone: "rumored",
    dot: true,
    field: "status",
    pills: null,
  });
  assert.deepEqual(getProductModalStatusPill("announced", null), {
    label: "Announced",
    tone: "announced",
    dot: true,
    field: "status",
    pills: null,
  });
  assert.equal(getProductModalStatusPill("", null), null);
});

test("product modal metadata uses status labels and readable dates", () => {
  assert.equal(getProductStatusLabel("released"), "Released");
  assert.equal(getProductStatusLabel("announced"), "Announced");
  assert.equal(getProductStatusLabel("rumored"), "Rumored");
  assert.equal(
    formatProductHeroDate({ fields: { releasedDate: "2026-03-11T00:00:00Z", status: "released" } }),
    "March 11, 2026",
  );
  assert.equal(
    formatProductHeroDate({ fields: { releasedDate: "2020-11-16", status: "released" } }),
    "November 16, 2020",
  );
  assert.equal(
    formatProductHeroDate({ fields: { releasedDate: "2026-03-01T00:00:00.000-08:00", status: "released" } }),
    "March 1, 2026",
  );
  assert.equal(formatProductHeroDate({ fields: { releasedDate: "2026-09", status: "released" } }), "September 2026");
  assert.equal(
    formatProductHeroDate({
      fields: {
        status: "rumored",
        releasedDate: "2027-03-10T00:00:00Z",
        features: ["Expected February or March 2027 launch window"],
      },
    }),
    "February or March 2027",
  );
  assert.equal(
    formatProductHeroDate({
      fields: {
        status: "rumored",
        rumoredDate: "2027-09-01T00:00:00Z",
        features: ["Expected fall 2027 launch window"],
      },
    }),
    "Fall 2027",
  );
});

test("product modal hero dates include a status-appropriate label", () => {
  assert.equal(
    formatProductHeroDateLabel({ fields: { releasedDate: "2026-04-01T00:00:00Z", status: "released" } }),
    "Released April 1, 2026",
  );
  assert.equal(
    formatProductHeroDateLabel({
      fields: { releasedDate: "2022-09-16T00:00:00Z", status: "released", availability: "discontinued" },
    }),
    "Released September 16, 2022",
  );
  assert.equal(
    formatProductHeroDateLabel({ fields: { releasedDate: "2026-09", status: "released" } }),
    "Released September 2026",
  );
  assert.equal(formatProductHeroDateLabel({ fields: { status: "released" } }), "");
  assert.equal(
    formatProductHeroDateLabel({
      fields: { status: "announced", releasedDate: "2027-03-15T00:00:00Z", announcedDate: "2026-09-09T00:00:00Z" },
    }),
    "Releases March 15, 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({ fields: { status: "announced", releasedDate: "2027-09" } }),
    "Releases September 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({ fields: { status: "announced", announcedDate: "2026-06-08T00:00:00Z" } }),
    "Announced June 8, 2026",
  );
  assert.equal(formatProductHeroDateLabel({ fields: { status: "announced" } }), "");
  assert.equal(
    formatProductHeroDateLabel({
      fields: {
        status: "rumored",
        releasedDate: "2027-03-10T00:00:00Z",
        features: ["Expected February or March 2027 launch window"],
      },
    }),
    "Expected February or March 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({
      fields: {
        status: "rumored",
        rumoredDate: "2027-09-01T00:00:00Z",
        features: ["Expected fall 2027 launch window"],
      },
    }),
    "Expected Fall 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({
      fields: {
        status: "rumored",
        releasedDate: "2027-12-15T00:00:00Z",
        rumoredDate: "2026-11-15T00:00:00Z",
      },
    }),
    "Expected December 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({ fields: { status: "rumored", rumoredDate: "2027-09" } }),
    "Expected September 2027",
  );
  assert.equal(formatProductHeroDateLabel({ fields: { status: "rumored" } }), "");
  assert.equal(
    formatProductHeroDateLabel({
      fields: {
        status: "rumored",
        features: ["Expected 2027 launch window"],
      },
    }),
    "Expected 2027",
  );
  assert.equal(
    formatProductHeroDateLabel({
      fields: { status: "released", announcedDate: "2026-03-16T00:00:00Z" },
    }),
    "Announced March 16, 2026",
  );
  assert.equal(getProductHeroDatePrefix({ fields: { status: "released", releasedDate: "2026-04-01" } }), "Released");
  assert.equal(getProductHeroDatePrefix({ fields: { status: "announced", releasedDate: "2027-03-15" } }), "Releases");
  assert.equal(getProductHeroDatePrefix({ fields: { status: "announced", announcedDate: "2026-06-08" } }), "Announced");
  assert.equal(getProductHeroDatePrefix({ fields: { status: "rumored", releasedDate: "2027-03-15" } }), "Expected");
  assert.equal(getProductHeroDatePrefix({ fields: { status: "released" } }), "");
});

test("hero date labels do not duplicate a prefix already present in the formatted date", () => {
  assert.equal(
    formatProductHeroDateLabel({
      fields: {
        status: "rumored",
        features: ["Expected February or March 2027 launch window"],
      },
    }),
    "Expected February or March 2027",
  );
  assert.equal(
    formatProductHeroDate({
      fields: {
        status: "rumored",
        features: ["Expected February or March 2027 launch window"],
      },
    }),
    "February or March 2027",
  );
});

test("sources parse publisher titles and pluralize report counts by status", () => {
  assert.deepEqual(
    parseSourceEntry({ fields: { title: "Apple - Say hello to MacBook Neo", url: "https://www.apple.com/newsroom/" } }),
    {
      publisher: "Apple",
      title: "Say hello to MacBook Neo",
      url: "https://www.apple.com/newsroom/",
    },
  );
  assert.equal(
    parseSourceEntry({ fields: { title: "Untitled", url: "https://www.macrumors.com/story" } }).publisher,
    "macrumors.com",
  );
  assert.equal(formatSourcesCountLabel([{}], "released"), "1 official report");
  assert.equal(formatSourcesCountLabel([{}, {}], "rumored"), "2 reports");
  assert.equal(
    getProductShareUrl("iphone-18-pro", "https://appleblueprints.com"),
    "https://appleblueprints.com/product/iphone-18-pro",
  );
  assert.deepEqual(
    getModalSourceEntries({
      fields: {
        sources: [{ fields: { title: "Apple - Say hello to MacBook Neo", url: "https://www.apple.com/newsroom/" } }],
        images: [{ fields: { description: "https://www.apple.com/macbook-neo.png" } }],
      },
    }).map((entry) => entry.publisher),
    ["Apple", "Image source"],
  );
  assert.equal(
    getModalSourceEntries({
      fields: {
        images: [{ fields: { description: "https://www.apple.com/macbook-neo.png" } }],
      },
    }).length,
    1,
  );
});

test("Explore cards omit Available, Latest model, and Older gen pills", () => {
  const latest = getProductModalStatusPill("released", "current", { isLatestGeneration: true });
  const older = getProductModalStatusPill("released", "current", { isSuperseded: true, isLatestGeneration: false });
  const discontinued = getProductModalStatusPill("released", "discontinued");
  const rumored = getProductModalStatusPill("rumored", null);
  const announced = getProductModalStatusPill("announced", null);

  assert.deepEqual(
    getExploreCardPills(latest).map((pill) => pill.label),
    [],
  );
  assert.deepEqual(
    getExploreCardPills(older).map((pill) => pill.label),
    [],
  );
  assert.deepEqual(
    getExploreCardPills(discontinued).map((pill) => pill.label),
    ["Discontinued"],
  );
  assert.deepEqual(getExploreCardPills(rumored), []);
  assert.deepEqual(getExploreCardPills(announced), []);
  assert.equal(getProductStatusLabel("rumored"), "Rumored");
});

test("Buyer's Guide cards omit Available and Latest model pills", () => {
  const latest = getProductModalStatusPill("released", "current", { isLatestGeneration: true });
  const older = getProductModalStatusPill("released", "current", { isSuperseded: true, isLatestGeneration: false });
  const discontinued = getProductModalStatusPill("released", "discontinued");
  const rumored = getProductModalStatusPill("rumored", null);

  assert.deepEqual(
    getBuyGuideCardPills(latest).map((pill) => pill.label),
    [],
  );
  assert.deepEqual(
    getBuyGuideCardPills(older).map((pill) => pill.label),
    ["Older gen"],
  );
  assert.deepEqual(
    getBuyGuideCardPills(discontinued).map((pill) => pill.label),
    ["Discontinued"],
  );
  assert.deepEqual(getBuyGuideCardPills(rumored), []);
});

test("Buyer's Guide stays on released products and is omitted for rumored products", () => {
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "released" } }), true);
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "announced" } }), true);
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "rumored" } }), false);
  assert.equal(getBuyerGuideHeading({ verdict: "buy" }, { fields: { status: "released" } }), "Good time to buy");
  assert.equal(getBuyerGuideHeading({ verdict: "mid-cycle" }, { fields: { status: "released" } }), "Still a good pick");
  assert.equal(formatElapsedDuration(90), "3 months");
  assert.equal(getBuyerGuideHeading({}, { fields: { status: "announced" } }), "Announced");
});

test("feature icons come from verified feature text", () => {
  assert.equal(getFeatureIconId("A18 Pro chip"), "chip");
  assert.equal(getFeatureIconId("12GB of RAM"), "memory");
  assert.equal(getFeatureIconId("Available in Silver, Indigo, Blush, and Citrus colors"), "finishes");
  assert.equal(getFeatureIconId("Apple Intelligence support"), "software");
  assert.equal(getFeatureIconId("Starting price of $599 USD"), "pricing");
});

test("a rumored product's Expected row never shows the placeholder day", async () => {
  const { getProductDateRows } = await import("../src/productFacts.js");
  const expected = (fields) => getProductDateRows({ fields }).find((row) => row.label === "Expected")?.value;
  assert.equal(expected({ status: "rumored", releasedDate: "2027-04-15T00:00-04:00", features: ["Expected spring 2027 launch window"] }), "Spring 2027");
  assert.equal(expected({ status: "rumored", releasedDate: "2027-12-15T00:00-04:00" }), "December 2027");
  assert.equal(expected({ status: "rumored" }), undefined);
});
