/**
 * Commercial fields on a Contentful `product` entry.
 * Released products carry them; rumored products omit them.
 *
 * @typedef {"current" | "discontinued"} ProductAvailability
 * @typedef {"unlocked-standard" | "retail-standard" | "historical-launch"} PriceBasis
 */

/**
 * Normalized commercial details for a catalog product.
 * Missing or invalid Contentful values become null so the UI can omit them.
 *
 * @typedef {Object} ProductCommercialDetails
 * @property {number | null} startingPrice Whole US dollar starting price.
 * @property {ProductAvailability | null} availability
 * @property {number | null} currentPriceUsd
 * @property {number | null} launchPriceUsd
 * @property {number | null} carrierActivatedPriceUsd
 * @property {string | null} priceCurrency
 * @property {PriceBasis | null} priceBasis
 */

/**
 * Display-ready USD pricing for a catalog product.
 *
 * @typedef {Object} ProductPriceDisplay
 * @property {number | null} amount Whole US dollars used for sorting, budgets, and JSON-LD.
 * @property {number | null} currentPriceUsd
 * @property {number | null} launchPriceUsd
 * @property {number | null} carrierActivatedPriceUsd
 * @property {boolean} isRumored
 * @property {boolean} isDiscontinued
 * @property {boolean} priceChangedSinceLaunch
 * @property {string} compactLabel Cards, lists, and Buyer's Guide rows.
 * @property {string} detailLabel Product modal primary price.
 * @property {string[]} detailNotes Subtle secondary lines for the product modal.
 * @property {string} factsLabel At-a-glance row label.
 * @property {string} factsValue At-a-glance primary price value.
 * @property {string} launchFactsValue At-a-glance launch price when it differs from current.
 */

export const availabilityLabels = {
  current: "Available · Latest model",
  discontinued: "Discontinued",
};

export const availabilityFilterLabels = {
  current: "Available",
  discontinued: "Discontinued",
};

export const AVAILABILITY_OPTIONS = [
  { id: "current", label: availabilityFilterLabels.current },
  { id: "discontinued", label: availabilityFilterLabels.discontinued },
];

const AVAILABILITY_VALUES = new Set(AVAILABILITY_OPTIONS.map((option) => option.id));
const PRICE_BASIS_VALUES = new Set(["unlocked-standard", "retail-standard", "historical-launch"]);

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const EMPTY_DISPLAY = {
  amount: null,
  currentPriceUsd: null,
  launchPriceUsd: null,
  carrierActivatedPriceUsd: null,
  isRumored: false,
  isDiscontinued: false,
  priceChangedSinceLaunch: false,
  compactLabel: "",
  detailLabel: "",
  detailNotes: [],
  factsLabel: "",
  factsValue: "",
  launchFactsValue: "",
};

/**
 * @param {unknown} value
 * @returns {value is number}
 */
export function isStartingPrice(value) {
  return typeof value === "number" && Number.isInteger(value) && value > 0;
}

/**
 * @param {unknown} value
 * @returns {value is ProductAvailability}
 */
export function isProductAvailability(value) {
  return typeof value === "string" && AVAILABILITY_VALUES.has(value);
}

/**
 * @param {unknown} value
 * @returns {number | null}
 */
export function readStartingPrice(value) {
  return isStartingPrice(value) ? value : null;
}

/**
 * @param {unknown} value
 * @returns {ProductAvailability | null}
 */
export function readAvailability(value) {
  return isProductAvailability(value) ? value : null;
}

/**
 * @param {unknown} value
 * @returns {PriceBasis | null}
 */
export function readPriceBasis(value) {
  return typeof value === "string" && PRICE_BASIS_VALUES.has(value) ? value : null;
}

const VISIBLE_USD_PRICE_SUFFIX = /\$([0-9][0-9,]*(?:\.[0-9]+)?)\s+USD\b/gi;

/**
 * Format a whole US dollar amount as `$1,199`.
 *
 * @param {unknown} amount
 * @returns {string}
 */
export function formatUsdAmount(amount) {
  if (!isStartingPrice(amount)) {
    return "";
  }

  return usdFormatter.format(amount);
}

/**
 * Remove a visible `USD` suffix from catalog copy such as `$1,299 USD`.
 * Leaves ISO currency codes in structured data untouched because those are not
 * written as `$amount USD`.
 *
 * @param {unknown} value
 * @returns {unknown}
 */
export function stripVisibleUsdPriceSuffix(value) {
  if (typeof value !== "string" || value.length === 0) {
    return value;
  }

  return value.replace(VISIBLE_USD_PRICE_SUFFIX, "$$$1");
}

/**
 * Strip visible USD suffixes from product descriptions and feature lists.
 * `priceCurrency` and other machine-readable fields stay unchanged.
 *
 * @param {{ items?: Array<{ fields?: Record<string, unknown> }> } | null | undefined} products
 * @returns {typeof products}
 */
export function sanitizeVisibleCatalogPrices(products) {
  const items = products?.items;
  if (!Array.isArray(items)) {
    return products;
  }

  for (const item of items) {
    const fields = item?.fields;
    if (!fields) {
      continue;
    }

    if (typeof fields.description === "string") {
      fields.description = stripVisibleUsdPriceSuffix(fields.description);
    }

    if (Array.isArray(fields.features)) {
      fields.features = fields.features.map((feature) =>
        typeof feature === "string" ? stripVisibleUsdPriceSuffix(feature) : feature,
      );
    }
  }

  return products;
}

/**
 * Read the optional commercial fields from a Contentful product entry.
 * Omitted, null, and invalid values stay null. Callers never render a placeholder.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {ProductCommercialDetails}
 */
export function getProductCommercialDetails(product) {
  const fields = product?.fields ?? {};
  return {
    startingPrice: readStartingPrice(fields.startingPrice),
    availability: readAvailability(fields.availability),
    currentPriceUsd: readStartingPrice(fields.currentPriceUsd),
    launchPriceUsd: readStartingPrice(fields.launchPriceUsd),
    carrierActivatedPriceUsd: readStartingPrice(fields.carrierActivatedPriceUsd),
    priceCurrency: typeof fields.priceCurrency === "string" ? fields.priceCurrency : null,
    priceBasis: readPriceBasis(fields.priceBasis),
  };
}

/**
 * Display amount used for budgets, sorting, and structured data.
 * Current products prefer `currentPriceUsd`; discontinued products prefer `launchPriceUsd`.
 * Missing standardized fields fall back to `startingPrice`.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {number | null}
 */
export function getStartingPrice(product) {
  return getProductPriceDisplay(product).amount;
}

/**
 * @param {{ fields?: { availability?: unknown } } | null | undefined} product
 * @returns {ProductAvailability | null}
 */
export function getAvailability(product) {
  return readAvailability(product?.fields?.availability);
}

/**
 * @param {ProductAvailability | null | undefined} availability
 * @returns {string}
 */
export function getAvailabilityLabel(availability) {
  return availabilityLabels[availability] ?? "";
}

/**
 * Format a whole US dollar starting price as `From $1,199`.
 * Missing, zero, and non-integer values return an empty string so the UI can omit them.
 *
 * @param {unknown} startingPrice
 * @returns {string}
 */
export function formatStartingPrice(startingPrice) {
  const amount = formatUsdAmount(startingPrice);
  return amount ? `From ${amount}` : "";
}

/**
 * Build compact and detail USD labels from Contentful pricing fields.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {ProductPriceDisplay}
 */
export function getProductPriceDisplay(product) {
  const fields = product?.fields ?? {};
  const status = fields.status;
  if (status === "rumored") {
    return { ...EMPTY_DISPLAY, isRumored: true };
  }

  const commercial = getProductCommercialDetails(product);
  const availability = commercial.availability;
  const isDiscontinued = availability === "discontinued" || commercial.priceBasis === "historical-launch";
  const launchPriceUsd = commercial.launchPriceUsd;
  const currentPriceUsd = commercial.currentPriceUsd;
  const fallbackPrice = commercial.startingPrice;
  const carrierActivatedPriceUsd = commercial.carrierActivatedPriceUsd;

  if (isDiscontinued) {
    const amount = launchPriceUsd ?? fallbackPrice;
    if (amount == null) {
      return { ...EMPTY_DISPLAY, isDiscontinued: true, launchPriceUsd, carrierActivatedPriceUsd };
    }

    const amountLabel = formatUsdAmount(amount);

    return {
      amount,
      currentPriceUsd,
      launchPriceUsd: launchPriceUsd ?? amount,
      carrierActivatedPriceUsd,
      isRumored: false,
      isDiscontinued: true,
      priceChangedSinceLaunch: false,
      compactLabel: `Launched at ${amountLabel}`,
      detailLabel: `Launch price: ${amountLabel}`,
      detailNotes: [],
      factsLabel: "Launch price",
      factsValue: amountLabel,
      launchFactsValue: "",
    };
  }

  const amount = currentPriceUsd ?? fallbackPrice;
  if (amount == null) {
    return {
      ...EMPTY_DISPLAY,
      currentPriceUsd,
      launchPriceUsd,
      carrierActivatedPriceUsd,
    };
  }

  const amountLabel = formatUsdAmount(amount);
  const priceChangedSinceLaunch = launchPriceUsd != null && launchPriceUsd !== amount;

  return {
    amount,
    currentPriceUsd: currentPriceUsd ?? amount,
    launchPriceUsd,
    carrierActivatedPriceUsd,
    isRumored: false,
    isDiscontinued: false,
    priceChangedSinceLaunch,
    compactLabel: `From ${amountLabel}`,
    detailLabel: `From ${amountLabel}`,
    detailNotes: [],
    factsLabel: "Starting price",
    factsValue: `From ${amountLabel}`,
    launchFactsValue: "",
  };
}

/**
 * Compact card/list label. Rumored products return an empty string.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {string}
 */
export function formatProductStartingPrice(product) {
  return getProductPriceDisplay(product).compactLabel;
}

/**
 * Product modal primary price label.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {string}
 */
export function formatProductDetailPrice(product) {
  return getProductPriceDisplay(product).detailLabel;
}

/**
 * Numeric price for JSON-LD offers. Rumored products return null.
 *
 * @param {{ fields?: Record<string, unknown> } | null | undefined} product
 * @returns {number | null}
 */
export function getJsonLdPrice(product) {
  return getProductPriceDisplay(product).amount;
}
