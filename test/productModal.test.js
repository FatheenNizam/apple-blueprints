import assert from "node:assert/strict";
import test from "node:test";
import {
  formatElapsedDuration,
  formatProductHeroDate,
  formatSourcesCountLabel,
  getBuyerGuideHeading,
  getModalSourceEntries,
  getProductShareUrl,
  getProductModalStatusPill,
  getProductStatusLabel,
  parseSourceEntry,
  shouldShowReleaseCycleCard,
} from "../src/productModal.js";
import { getFeatureIconId } from "../src/featureIcons.js";

test("product modal shows one status pill", () => {
  assert.deepEqual(getProductModalStatusPill("released", "current"), {
    label: "Latest model",
    tone: "current",
    dot: true,
    field: "availability",
  });
  assert.deepEqual(getProductModalStatusPill("released", "discontinued"), {
    label: "Discontinued",
    tone: "discontinued",
    dot: false,
    field: "availability",
  });
  assert.deepEqual(getProductModalStatusPill("released", null), {
    label: "Released",
    tone: "released",
    dot: true,
    field: "status",
  });
  assert.deepEqual(getProductModalStatusPill("released"), {
    label: "Released",
    tone: "released",
    dot: true,
    field: "status",
  });
  assert.deepEqual(getProductModalStatusPill("rumored", null), {
    label: "Rumored",
    tone: "rumored",
    dot: true,
    field: "status",
  });
  assert.deepEqual(getProductModalStatusPill("announced", null), {
    label: "Announced",
    tone: "announced",
    dot: true,
    field: "status",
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

test("Buyer's Guide stays on released products and is omitted for rumored products", () => {
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "released" } }), true);
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "announced" } }), true);
  assert.equal(shouldShowReleaseCycleCard({ fields: { status: "rumored" } }), false);
  assert.equal(getBuyerGuideHeading({ verdict: "buy" }, { fields: { status: "released" } }), "Good time to buy");
  assert.equal(getBuyerGuideHeading({ verdict: "mid-cycle" }, { fields: { status: "released" } }), "Neutral");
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
