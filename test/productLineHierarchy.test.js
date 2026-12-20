import assert from "node:assert/strict";
import test from "node:test";
import { productIcons } from "../src/productIcons.js";
import {
  PRODUCT_LINE_GROUPS,
  getCatalogProductLineGroups,
  getEffectiveProductLine,
  getProductLineFilterChips,
  getProductLineGroup,
  isMainProductLineSelected,
  selectProductSubLine,
  toggleMainProductLine,
} from "../src/productLineHierarchy.js";

const catalogLines = [
  "iPhone",
  "iPhone Air",
  "iPhone Pro",
  "iPhone e",
  "iPhone SE",
  "MacBook Air",
  "MacBook Pro",
  "MacBook Neo",
  "iMac",
  "Mac mini",
  "Mac Studio",
  "Mac Pro",
  "iPad",
  "iPad Air",
  "iPad Pro",
  "iPad mini",
  "Apple Pencil",
  "Magic Keyboard",
  "Magic Keyboard for iPad Pro",
  "Apple Watch Series",
  "Apple Watch SE",
  "Apple Watch Ultra",
  "AirPods",
  "AirPods Pro",
  "AirPods Max",
  "Apple Vision Pro",
  "HomePod",
  "Apple TV 4K",
  "Studio Display",
  "AirTag",
  "Charging",
  "Accessory",
];

test("main product line icons reuse the timeline Material Symbols", () => {
  const expectedIconLines = {
    iphone: "iPhone",
    mac: "MacBook Air",
    ipad: "iPad",
    watch: "Apple Watch Series",
    airpods: "AirPods",
    vision: "Apple Vision Pro",
    home: "HomePod",
    displays: "Studio Display",
    accessories: "AirTag",
  };

  PRODUCT_LINE_GROUPS.forEach((group) => {
    assert.equal(group.iconProductLine, expectedIconLines[group.id]);
    assert.ok(productIcons[group.iconProductLine], `${group.label} should reuse a timeline product icon`);
  });

  assert.equal(productIcons.AirPods, "headphones");
  assert.equal(productIcons["Apple Vision Pro"], "head_mounted_device");
  assert.equal(productIcons.iPhone, "mobile_3");
  assert.equal(productIcons["MacBook Air"], "laptop_mac");
  assert.equal(productIcons.iPad, "tablet");
  assert.equal(productIcons["Apple Watch Series"], "watch");
  assert.equal(productIcons.HomePod, "speaker");
  assert.equal(productIcons["Studio Display"], "desktop_windows");
  assert.equal(productIcons.AirTag, "nest_tag");
});

test("iPhone Duo is treated as its own iPhone sub-line", () => {
  assert.equal(getEffectiveProductLine({ fields: { productName: "iPhone Duo", productLine: "iPhone" } }), "iPhone Duo");
  assert.equal(getProductLineGroup("iPhone Duo")?.id, "iphone");
  assert.equal(productIcons["iPhone Duo"], "mobile_3");
});

test("every catalog product line maps to a main product line", () => {
  catalogLines.forEach((line) => {
    assert.ok(getProductLineGroup(line), `${line} should belong to a main product line`);
  });
});

test("catalog groups only include sub-lines that exist in the catalog", () => {
  const groups = getCatalogProductLineGroups(catalogLines);
  const groupedLines = groups.flatMap((group) => group.subLines);

  assert.deepEqual(groupedLines.sort(), [...catalogLines].sort());
  assert.equal(groups.find((group) => group.id === "iphone").subLines.includes("iPhone Pro"), true);
  assert.equal(groups.find((group) => group.id === "mac").label, "Mac");
  assert.equal(
    groups.some((group) => group.subLines.includes("Apple TV HD")),
    false,
  );
});

test("selecting a main product line selects every present sub-line", () => {
  const groups = getCatalogProductLineGroups(catalogLines);
  const iphone = groups.find((group) => group.id === "iphone");
  const selected = toggleMainProductLine(iphone, []);

  assert.equal(isMainProductLineSelected(iphone, selected), true);
  assert.deepEqual(selected.sort(), [...iphone.subLines].sort());
  assert.deepEqual(toggleMainProductLine(iphone, selected), []);
});

test("selecting a sub-line from a fully selected main line narrows to that sub-line", () => {
  const groups = getCatalogProductLineGroups(catalogLines);
  const iphone = groups.find((group) => group.id === "iphone");
  const allIphone = toggleMainProductLine(iphone, ["MacBook Air"]);

  assert.deepEqual(selectProductSubLine(iphone, "iPhone Pro", allIphone).sort(), ["MacBook Air", "iPhone Pro"].sort());
});

test("filter chips use main-line and sub-line labels", () => {
  const groups = getCatalogProductLineGroups(catalogLines);

  assert.deepEqual(
    getProductLineFilterChips(["iPhone", "iPhone Air", "iPhone Pro", "iPhone e", "iPhone SE"], groups).map(
      (chip) => chip.label,
    ),
    ["iPhone"],
  );
  assert.deepEqual(
    getProductLineFilterChips(["iPhone Pro"], groups).map((chip) => chip.label),
    ["iPhone > iPhone Pro"],
  );
  assert.deepEqual(
    getProductLineFilterChips(["MacBook Air", "iPad Pro"], groups).map((chip) => chip.label),
    ["Mac > MacBook Air", "iPad > iPad Pro"],
  );
});
