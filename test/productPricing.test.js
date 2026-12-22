import assert from "node:assert/strict";
import test from "node:test";
import {
  formatProductDetailPrice,
  formatProductStartingPrice,
  formatStartingPrice,
  formatUsdAmount,
  getAvailability,
  getAvailabilityLabel,
  getJsonLdPrice,
  getProductCommercialDetails,
  getProductPriceDisplay,
  getStartingPrice,
  readAvailability,
  readStartingPrice,
  sanitizeVisibleCatalogPrices,
  stripVisibleUsdPriceSuffix,
} from "../src/productPricing.js";

test("starting price formats whole US dollars without a USD suffix", () => {
  assert.equal(formatUsdAmount(1199), "$1,199");
  assert.equal(formatStartingPrice(1199), "From $1,199");
  assert.equal(formatStartingPrice(599), "From $599");
  assert.equal(formatStartingPrice(2499), "From $2,499");
  assert.equal(formatStartingPrice(9), "From $9");
  assert.equal(formatUsdAmount(1199).includes("USD"), false);
  assert.equal(formatStartingPrice(1199).includes("USD"), false);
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
    currentPriceUsd: null,
    launchPriceUsd: null,
    carrierActivatedPriceUsd: null,
    priceCurrency: null,
    priceBasis: null,
  });
  assert.deepEqual(getProductCommercialDetails({ fields: { availability: "discontinued", startingPrice: 799 } }), {
    startingPrice: 799,
    availability: "discontinued",
    currentPriceUsd: null,
    launchPriceUsd: null,
    carrierActivatedPriceUsd: null,
    priceCurrency: null,
    priceBasis: null,
  });
  assert.deepEqual(getProductCommercialDetails({ fields: {} }), {
    startingPrice: null,
    availability: null,
    currentPriceUsd: null,
    launchPriceUsd: null,
    carrierActivatedPriceUsd: null,
    priceCurrency: null,
    priceBasis: null,
  });
  assert.deepEqual(getProductCommercialDetails({ fields: { startingPrice: null, availability: null } }), {
    startingPrice: null,
    availability: null,
    currentPriceUsd: null,
    launchPriceUsd: null,
    carrierActivatedPriceUsd: null,
    priceCurrency: null,
    priceBasis: null,
  });
  assert.deepEqual(getProductCommercialDetails(undefined), {
    startingPrice: null,
    availability: null,
    currentPriceUsd: null,
    launchPriceUsd: null,
    carrierActivatedPriceUsd: null,
    priceCurrency: null,
    priceBasis: null,
  });
  assert.equal(readStartingPrice(0), null);
  assert.equal(readAvailability("Current"), null);
  assert.equal(readAvailability("sold"), null);
  assert.equal(getStartingPrice({ fields: { startingPrice: 2899 } }), 2899);
  assert.equal(getAvailability({ fields: {} }), null);
  assert.equal(getAvailabilityLabel("current"), "Available · Latest model");
  assert.equal(getAvailabilityLabel("discontinued"), "Discontinued");
  assert.equal(getAvailabilityLabel(null), "");
  assert.equal(
    formatProductStartingPrice({ fields: { startingPrice: 1199, availability: "current" } }),
    "From $1,199",
  );
  assert.equal(formatProductStartingPrice({ fields: {} }), "");
});

test("current products keep a single USD starting price when launch price is unchanged", () => {
  const product = {
    fields: {
      status: "released",
      availability: "current",
      startingPrice: 1199,
      currentPriceUsd: 1199,
      launchPriceUsd: 1199,
      priceCurrency: "USD",
    },
  };

  const display = getProductPriceDisplay(product);
  assert.equal(display.compactLabel, "From $1,199");
  assert.equal(display.detailLabel, "From $1,199");
  assert.deepEqual(display.detailNotes, []);
  assert.equal(display.priceChangedSinceLaunch, false);
  assert.equal(getStartingPrice(product), 1199);
  assert.equal(getJsonLdPrice(product), 1199);
});

test("current products show only the live unlocked USD price", () => {
  const product = {
    fields: {
      status: "released",
      availability: "current",
      startingPrice: 1299,
      currentPriceUsd: 1299,
      launchPriceUsd: 1099,
    },
  };

  const display = getProductPriceDisplay(product);
  assert.equal(display.compactLabel, "From $1,299");
  assert.equal(display.detailLabel, "From $1,299");
  assert.deepEqual(display.detailNotes, []);
  assert.equal(display.launchFactsValue, "");
  assert.equal(display.launchPriceUsd, 1099);
  assert.equal(formatProductStartingPrice(product), "From $1,299");
  assert.equal(formatProductDetailPrice(product), "From $1,299");
});

test("current iPhones show only the unlocked USD price", () => {
  const iphone16 = getProductPriceDisplay({
    fields: {
      status: "released",
      availability: "current",
      currentPriceUsd: 829,
      launchPriceUsd: 799,
      carrierActivatedPriceUsd: 799,
    },
  });
  assert.equal(iphone16.detailLabel, "From $829");
  assert.deepEqual(iphone16.detailNotes, []);
  assert.equal(iphone16.launchPriceUsd, 799);

  const iphone17 = getProductPriceDisplay({
    fields: {
      status: "released",
      availability: "current",
      currentPriceUsd: 929,
      launchPriceUsd: 829,
      carrierActivatedPriceUsd: 899,
    },
  });
  assert.equal(iphone17.compactLabel, "From $929");
  assert.equal(iphone17.detailLabel, "From $929");
  assert.deepEqual(iphone17.detailNotes, []);
  assert.equal(iphone17.launchPriceUsd, 829);
});

test("discontinued products never imply a current retail price", () => {
  const iphone13 = getProductPriceDisplay({
    fields: {
      status: "released",
      availability: "discontinued",
      startingPrice: 829,
      launchPriceUsd: 829,
      carrierActivatedPriceUsd: 799,
      priceBasis: "historical-launch",
    },
  });
  assert.equal(iphone13.compactLabel, "Launched at $829");
  assert.equal(iphone13.detailLabel, "Launch price: $829");
  assert.deepEqual(iphone13.detailNotes, []);
  assert.equal(iphone13.factsLabel, "Launch price");
  assert.equal(iphone13.factsValue, "$829");
  assert.equal(
    getStartingPrice({ fields: { availability: "discontinued", launchPriceUsd: 829, startingPrice: 799 } }),
    829,
  );
});

test("rumored products render no price even if commercial fields are present", () => {
  const display = getProductPriceDisplay({
    fields: {
      status: "rumored",
      startingPrice: 1199,
      currentPriceUsd: 1199,
      launchPriceUsd: 1199,
    },
  });
  assert.equal(display.compactLabel, "");
  assert.equal(display.detailLabel, "");
  assert.equal(display.amount, null);
  assert.equal(formatProductStartingPrice({ fields: { status: "rumored", startingPrice: 1199 } }), "");
  assert.equal(getJsonLdPrice({ fields: { status: "rumored", startingPrice: 1199 } }), null);
});

test("visible catalog copy drops a USD suffix while ISO currency codes stay intact", () => {
  assert.equal(stripVisibleUsdPriceSuffix("Starting at $1,299 USD"), "Starting at $1,299");
  assert.equal(stripVisibleUsdPriceSuffix("$29 USD each, $99 USD for pack of 4"), "$29 each, $99 for pack of 4");
  assert.equal(
    stripVisibleUsdPriceSuffix("a more affordable price of $249 USD."),
    "a more affordable price of $249.",
  );
  assert.equal(stripVisibleUsdPriceSuffix("priceCurrency USD"), "priceCurrency USD");

  const products = {
    items: [
      {
        fields: {
          description: "Priced at $249 USD.",
          features: ["Starting at $549 USD"],
          priceCurrency: "USD",
        },
      },
    ],
  };
  sanitizeVisibleCatalogPrices(products);
  assert.equal(products.items[0].fields.description, "Priced at $249.");
  assert.deepEqual(products.items[0].fields.features, ["Starting at $549"]);
  assert.equal(products.items[0].fields.priceCurrency, "USD");
});

test("missing standardized fields fall back to startingPrice", () => {
  assert.equal(
    formatProductStartingPrice({ fields: { status: "released", availability: "current", startingPrice: 899 } }),
    "From $899",
  );
  assert.equal(
    formatProductDetailPrice({ fields: { status: "released", availability: "discontinued", startingPrice: 799 } }),
    "Launch price: $799",
  );
  assert.equal(
    formatProductStartingPrice({ fields: { status: "released", availability: "discontinued", startingPrice: 799 } }),
    "Launched at $799",
  );
});
