import assert from "node:assert/strict";
import test from "node:test";
import { getFeatureIconId } from "../src/featureIcons.js";

test("feature icons match the subject of verified catalog copy", () => {
  assert.equal(getFeatureIconId("A19 chip"), "chip");
  assert.equal(getFeatureIconId("H3 chip"), "chip");
  assert.equal(getFeatureIconId("48MP Fusion Main camera with variable aperture"), "camera");
  assert.equal(getFeatureIconId("Smaller Dynamic Island"), "display");
  assert.equal(getFeatureIconId("120Hz refresh rate on the standard model"), "display");
  assert.equal(getFeatureIconId("USB-C charging standard"), "battery");
  assert.equal(getFeatureIconId("Faster charging support"), "battery");
  assert.equal(getFeatureIconId("Improved Active Noise Cancellation"), "audio");
  assert.equal(getFeatureIconId("Heart rate monitoring"), "health");
  assert.equal(getFeatureIconId("Wi-Fi 7 support"), "connectivity");
  assert.equal(getFeatureIconId("New Lavender, Sage, and Mist Blue color options"), "finishes");
  assert.equal(getFeatureIconId("iOS 27 with Apple Intelligence and Siri AI"), "software");
});

test("AirTag and value copy resolve to specific icons instead of the fallback", () => {
  assert.equal(getFeatureIconId("Second-generation Ultra Wideband chip"), "chip");
  assert.equal(getFeatureIconId("Up to 3× longer Precision Finding range"), "location");
  assert.equal(getFeatureIconId("Improved anti-stalking protections"), "security");
  assert.equal(getFeatureIconId("Harder-to-remove internal speaker"), "audio");
  assert.equal(getFeatureIconId("Enhanced speaker volume"), "audio");
  assert.equal(getFeatureIconId("Improved battery efficiency"), "battery");
  assert.equal(getFeatureIconId("More accurate location tracking"), "location");
  assert.equal(getFeatureIconId("Better Find My network responsiveness"), "connectivity");
  assert.equal(getFeatureIconId("Expanded Lost Mode features"), "security");
  assert.equal(getFeatureIconId("Starting price of $599 USD"), "pricing");
  assert.equal(getFeatureIconId("Thunderbolt 5 ports"), "connectivity");
  assert.equal(getFeatureIconId("Fitness tracking"), "health");
  assert.equal(getFeatureIconId("A quieter unibody enclosure"), "spark");
});
