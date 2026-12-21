import assert from "node:assert/strict";
import test from "node:test";
import {
  formatProductStartingPrice,
  formatStartingPrice,
  getAvailability,
  getAvailabilityLabel,
  getProductCommercialDetails,
  getStartingPrice,
  readAvailability,
  readStartingPrice,
} from "../src/productPricing.js";

test("starting price formats whole US dollars and omits missing values", () => {
  assert.equal(formatStartingPrice(1199), "From $1,199");
  assert.equal(formatStartingPrice(599), "From $599");
  assert.equal(formatStartingPrice(2499), "From $2,499");
  assert.equal(formatStartingPrice(9), "From $9");
  assert.equal(formatStartingPrice(null), "");
  assert.equal(formatStartingPrice(undefined), "");
  assert.equal(formatStartingPrice(0), "");
  assert.equal(formatStartingPrice(-100), "");
  assert.equal(formatStartingPrice(1199.5), "");
  assert.equal(formatStartingPrice("1199"), "");
  assert.equal(formatStartingPrice(Number.NaN), "");
  assert.equal(formatStartingPrice(Number.POSITIVE_INFINITY), "");
});

test("commercial fields stay optional and strictly typed", () => {
  assert.deepEqual(getProductCommercialDetails({ fields: { startingPrice: 899, availability: "current" } }), {
    startingPrice: 899,
    availability: "current",
  });
  assert.deepEqual(getProductCommercialDetails({ fields: { availability: "discontinued", startingPrice: 799 } }), {
    startingPrice: 799,
    availability: "discontinued",
  });
  assert.deepEqual(getProductCommercialDetails({ fields: {} }), { startingPrice: null, availability: null });
  assert.deepEqual(getProductCommercialDetails({ fields: { startingPrice: null, availability: null } }), {
    startingPrice: null,
    availability: null,
  });
  assert.deepEqual(getProductCommercialDetails(undefined), { startingPrice: null, availability: null });
  assert.equal(readStartingPrice(0), null);
  assert.equal(readAvailability("Current"), null);
  assert.equal(readAvailability("sold"), null);
  assert.equal(getStartingPrice({ fields: { startingPrice: 2899 } }), 2899);
  assert.equal(getAvailability({ fields: {} }), null);
  assert.equal(getAvailabilityLabel("current"), "Available · Latest model");
  assert.equal(getAvailabilityLabel("discontinued"), "Discontinued");
  assert.equal(getAvailabilityLabel(null), "");
  assert.equal(formatProductStartingPrice({ fields: { startingPrice: 1199 } }), "From $1,199");
  assert.equal(formatProductStartingPrice({ fields: {} }), "");
});
