import assert from "node:assert/strict";
import test from "node:test";
import {
  buildBuyerGuideSummary,
  formatElapsedDuration,
  formatProductHeroDate,
  formatSourcesCountLabel,
  getBuyerGuideHeading,
  getProductShareUrl,
  getProductStatusLabel,
  parseSourceEntry,
} from "../src/productModal.js";
import { getFeatureCategory } from "../src/featureIcons.js";

test("product modal metadata uses status labels and readable dates", () => {
  assert.equal(getProductStatusLabel("released"), "Released");
  assert.equal(getProductStatusLabel("announced"), "Announced");
  assert.equal(getProductStatusLabel("rumored"), "Rumored");
  assert.equal(formatProductHeroDate({ fields: { releasedDate: "2026-09-18T00:00:00Z", status: "released" } }), "September 2026");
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
});

test("sources parse publisher titles and pluralize report counts by status", () => {
  assert.deepEqual(parseSourceEntry({ fields: { title: "Apple - Say hello to MacBook Neo", url: "https://www.apple.com/newsroom/" } }), {
    publisher: "Apple",
    title: "Say hello to MacBook Neo",
    url: "https://www.apple.com/newsroom/",
  });
  assert.equal(parseSourceEntry({ fields: { title: "Untitled", url: "https://www.macrumors.com/story" } }).publisher, "macrumors.com");
  assert.equal(formatSourcesCountLabel([{}], "released"), "1 official report");
  assert.equal(formatSourcesCountLabel([{}, {}], "rumored"), "2 reports");
  assert.equal(getProductShareUrl("iphone-18-pro", "https://appleblueprints.com"), "https://appleblueprints.com/product/iphone-18-pro");
});

test("buyer guide headings and summaries adapt to released and rumored products", () => {
  assert.equal(getBuyerGuideHeading({ verdict: "buy" }, { fields: { status: "released" } }), "Good time to buy");
  assert.equal(getBuyerGuideHeading({ verdict: "mid-cycle" }, { fields: { status: "released" } }), "Neutral");
  assert.equal(getBuyerGuideHeading({}, { fields: { status: "rumored" } }), "Not released yet");
  assert.equal(formatElapsedDuration(90), "3 months");

  const rumored = buildBuyerGuideSummary(
    {
      daysSinceRelease: 90,
      latestProduct: { name: "MacBook Neo", slug: "macbook-neo" },
    },
    { fields: { status: "rumored", productName: "MacBook Neo (A19 Pro)" } },
  );
  assert.equal(rumored.text, "The current MacBook Neo is 3 months old. The next model has not been confirmed.");
  assert.equal(rumored.linkLabel, "MacBook Neo");
});

test("feature categories come from verified feature text", () => {
  assert.equal(getFeatureCategory("A18 Pro chip").label, "Chip");
  assert.equal(getFeatureCategory("12GB of RAM").label, "Memory");
  assert.equal(getFeatureCategory("Available in Silver, Indigo, Blush, and Citrus colors").label, "Finishes");
  assert.equal(getFeatureCategory("Apple Intelligence support").label, "Software");
  assert.equal(getFeatureCategory("Starting price of $599 USD").label, "Highlight");
});
