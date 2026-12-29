import { test } from "node:test";
import assert from "node:assert/strict";
import { splitChipName } from "../src/chipName.js";

test("chips in brackets move to their own list", () => {
  assert.deepEqual(splitChipName("MacBook Pro 14-inch (M3 / M3 Pro / M3 Max)"), {
    name: "MacBook Pro 14-inch",
    chips: ["M3", "M3 Pro", "M3 Max"],
  });
  assert.deepEqual(splitChipName("iPad mini (A17 Pro)"), { name: "iPad mini", chips: ["A17 Pro"] });
});

test("other brackets and accessory fit notes stay in the name", () => {
  for (const name of [
    "AirPods Pro (3rd generation)",
    "Apple Pencil (USB-C)",
    "MagSafe Charger (25W)",
    "Studio Display (2026)",
    "MacBook Pro 14-inch (PROLED XDR)",
    "Magic Keyboard for iPad Pro (M4)",
    "iPhone 18 Pro",
  ]) {
    assert.deepEqual(splitChipName(name), { name, chips: [] });
  }
});
