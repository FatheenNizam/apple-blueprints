import assert from "node:assert/strict";
import test from "node:test";
import {
  createDefaultFilters,
  getActiveFilterChips,
  getActiveFilterCount,
  getActivePresetId,
  productMatchesFilters,
} from "../src/filterProducts.js";
import { filterBuyGuideGroups, getBuyGuideGroups } from "../src/releaseCycle.js";

const NOW = new Date("2026-12-20T12:00:00Z");

function product({ name, status = "released", availability, startingPrice, productLine = "iPhone", releasedDate }) {
  return {
    sys: { id: name },
    fields: {
      productName: name,
      slug: name.toLowerCase().replace(/\s+/g, "-"),
      productLine,
      status,
      availability,
      startingPrice,
      releasedDate: releasedDate ?? (status === "released" ? "2024-09-20T00:00:00Z" : "2027-09-01T00:00:00Z"),
    },
  };
}

test("availability filtering is optional and keeps status filters unchanged", () => {
  const current = product({ name: "iPhone 17", availability: "current", startingPrice: 929 });
  const discontinued = product({
    name: "iPhone 14",
    availability: "discontinued",
    startingPrice: 799,
    releasedDate: "2022-09-16T00:00:00Z",
  });
  const rumored = product({ name: "iPhone 20 Pro", status: "rumored", productLine: "iPhone Pro" });
  const legacyFilters = { query: "", statuses: ["released"], productLines: [], years: [] };

  assert.equal(productMatchesFilters(current, legacyFilters), true);
  assert.equal(productMatchesFilters(discontinued, legacyFilters), true);
  assert.equal(productMatchesFilters(rumored, legacyFilters), false);
  assert.equal(productMatchesFilters(rumored, { ...legacyFilters, statuses: ["rumored"] }), true);

  const defaults = createDefaultFilters();
  assert.deepEqual(defaults.availabilities, []);
  assert.equal(productMatchesFilters(current, defaults), true);
  assert.equal(productMatchesFilters(rumored, { ...defaults, availabilities: ["current"] }), false);
  assert.equal(productMatchesFilters(current, { ...defaults, availabilities: ["current"] }), true);
  assert.equal(productMatchesFilters(discontinued, { ...defaults, availabilities: ["current"] }), false);
  assert.equal(productMatchesFilters(discontinued, { ...defaults, availabilities: ["discontinued"] }), true);
  assert.equal(
    productMatchesFilters(current, { ...defaults, statuses: ["released"], availabilities: ["discontinued"] }),
    false,
  );
  assert.equal(
    productMatchesFilters(discontinued, { ...defaults, statuses: ["released"], availabilities: ["discontinued"] }),
    true,
  );
});

test("availability chips count beside status filters and presets stay status-only", () => {
  const filters = {
    ...createDefaultFilters(),
    statuses: ["released"],
    availabilities: ["current"],
  };

  assert.equal(getActiveFilterCount(filters), 2);
  assert.deepEqual(
    getActiveFilterChips(filters).map((chip) => chip.label),
    ["Released", "Latest model"],
  );
  assert.equal(getActivePresetId(filters), null);
  assert.equal(getActivePresetId({ ...createDefaultFilters(), statuses: ["rumored", "announced"] }), "upcoming");
});

test("buyer's guide availability filter follows the product on the row", () => {
  const products = [
    product({
      name: "iPhone 17",
      productLine: "iPhone",
      availability: "current",
      startingPrice: 929,
      releasedDate: "2025-09-19T00:00:00Z",
    }),
    product({
      name: "iPhone 14",
      productLine: "iPhone",
      availability: "discontinued",
      startingPrice: 799,
      releasedDate: "2022-09-16T00:00:00Z",
    }),
    product({
      name: "Studio Display XDR",
      productLine: "Studio Display XDR",
      availability: "current",
      startingPrice: 2899,
      releasedDate: "2026-03-04T00:00:00Z",
    }),
    product({
      name: "iPhone 20 Pro",
      productLine: "iPhone Pro",
      status: "rumored",
      releasedDate: "2027-09-01T00:00:00Z",
    }),
  ];

  const groups = getBuyGuideGroups(products, NOW);
  const currentOnly = filterBuyGuideGroups(
    groups,
    { ...createDefaultFilters(), availabilities: ["current"] },
    products,
  );
  const names = currentOnly.flatMap((group) => group.subLines.map((cycle) => cycle.latestProduct?.name));

  assert.ok(names.includes("iPhone 17"));
  assert.ok(names.includes("Studio Display XDR"));
  assert.equal(names.includes("iPhone 20 Pro"), false);
  assert.equal(
    currentOnly.flatMap((group) => group.subLines).some((cycle) => cycle.productLine === "iPhone Pro"),
    false,
  );

  const iphone = groups.flatMap((group) => group.subLines).find((cycle) => cycle.productLine === "iPhone");
  assert.equal(iphone.latestProduct.name, "iPhone 17");
  assert.equal(iphone.latestProduct.startingPrice, 929);
  assert.equal(iphone.latestProduct.availability, "current");
});
