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
    accessories: "Magic Mouse",
  };

  PRODUCT_LINE_GROUPS.forEach((group) => {
    assert.equal(group.iconProductLine, expectedIconLines[group.id]);
    assert.ok(productIcons[group.iconProductLine], `${group.label} should reuse a timeline product icon`);
  });

  assert.equal(productIcons.AirPods, "earbuds");
  assert.equal(productIcons["AirPods Max"], "headphones");
  assert.equal(productIcons["Mac mini"], "mac-box");
  assert.equal(productIcons["Mac Pro"], "mac-tower");
  assert.equal(productIcons["Apple Vision Pro"], "goggles");
  assert.equal(productIcons.iPhone, "smartphone");
  assert.equal(productIcons["MacBook Air"], "laptop");
  assert.equal(productIcons.iPad, "tablet");
  assert.equal(productIcons["Apple Watch Series"], "watch");
  assert.equal(productIcons.HomePod, "speaker");
  assert.equal(productIcons["Studio Display"], "display");
  assert.equal(productIcons.AirTag, "tag-locator");
});

test("iPhone Duo is treated as its own iPhone sub-line", () => {
  assert.equal(getEffectiveProductLine({ fields: { productName: "iPhone Duo", productLine: "iPhone" } }), "iPhone Duo");
  assert.equal(getProductLineGroup("iPhone Duo")?.id, "iphone");
  assert.equal(productIcons["iPhone Duo"], "smartphone");
});

test("distinct hardware categories map to their own sub-lines", () => {
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "Apple Glasses", productLine: "Apple Vision Pro" } }),
    "Apple Glasses",
  );
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "Apple HomeView Max", productLine: "HomePod" } }),
    "Apple HomeView",
  );
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "HomePod mini 2", productLine: "HomePod" } }),
    "HomePod mini",
  );
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "Siri Remote (3rd generation)", productLine: "Apple TV 4K" } }),
    "Siri Remote",
  );
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "Studio Display XDR", productLine: "Studio Display" } }),
    "Studio Display XDR",
  );
  assert.equal(
    getEffectiveProductLine({ fields: { productName: "Apple Pencil Pro", productLine: "Apple Pencil" } }),
    "Apple Pencil Pro",
  );
  assert.equal(getProductLineGroup("Apple Glasses")?.id, "vision");
  assert.equal(getProductLineGroup("Apple HomeView")?.id, "home");
  assert.equal(productIcons["Apple Glasses"], "glasses");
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
