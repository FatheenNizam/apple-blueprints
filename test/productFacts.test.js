import assert from "node:assert/strict";
import test from "node:test";
import { getAtAGlanceRows, getProductDateRows } from "../src/productFacts.js";

test("at a glance omits empty rows and hides rumored price and availability", () => {
  const released = getAtAGlanceRows({
    fields: {
      productLine: "MacBook Air",
      productName: "MacBook Air 13-inch (M5)",
      spec: ["M5"],
      generation: 7,
      announcedDate: "2026-03-04T00:00:00Z",
      releasedDate: "2026-03-11T00:00:00Z",
      startingPrice: 1299,
      currentPriceUsd: 1299,
      launchPriceUsd: 1099,
      availability: "current",
      status: "released",
    },
  });

  assert.deepEqual(
    released.map((row) => row.label),
    ["Product line", "Chip", "Generation", "Starting price", "Launch price", "Availability"],
  );
  assert.equal(released.find((row) => row.label === "Chip").value, "M5");
  assert.equal(released.find((row) => row.label === "Starting price").value, "From $1,299 USD");
  assert.equal(released.find((row) => row.label === "Launch price").value, "$1,099 USD");
  assert.equal(released.find((row) => row.label === "Availability").value, "Latest model");
  assert.equal(
    released.some((row) => /carrier/i.test(row.label) || /carrier activation/i.test(row.value)),
    false,
  );

  const iphone16 = getAtAGlanceRows({
    fields: {
      productLine: "iPhone",
      productName: "iPhone 16",
      status: "released",
      availability: "current",
      currentPriceUsd: 829,
      launchPriceUsd: 799,
      carrierActivatedPriceUsd: 799,
    },
  });
  assert.equal(iphone16.find((row) => row.label === "Starting price").value, "From $829 USD");
  assert.equal(iphone16.find((row) => row.label === "Launch price").value, "$799 USD");
  assert.equal(
    iphone16.some((row) => /carrier/i.test(`${row.label} ${row.value}`)),
    false,
  );

  const rumored = getAtAGlanceRows({
    fields: {
      productLine: "iPhone",
      productName: "iPhone 18",
      status: "rumored",
      rumoredDate: "2026-12-18T00:00:00Z",
      releasedDate: "2027-03-15T00:00:00Z",
      features: ["Expected early 2027 launch window"],
    },
  });

  assert.deepEqual(
    rumored.map((row) => row.label),
    ["Product line"],
  );
});

test("dates table omits missing dates and labels rumored release dates as expected", () => {
  assert.deepEqual(
    getProductDateRows({
      fields: {
        status: "released",
        announcedDate: "2026-09-09T00:00:00Z",
        releasedDate: "2026-09-18T00:00:00Z",
      },
    }),
    [
      { label: "Announced", value: "September 9, 2026" },
      { label: "Released", value: "September 18, 2026" },
    ],
  );

  assert.deepEqual(
    getProductDateRows({
      fields: {
        status: "rumored",
        rumoredDate: "2026-12-18T00:00:00Z",
        releasedDate: "2027-03-15T00:00:00Z",
      },
    }),
    [
      { label: "Rumored", value: "December 18, 2026" },
      { label: "Expected", value: "March 15, 2027" },
    ],
  );
});
