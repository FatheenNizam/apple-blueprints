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
