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
 * @property {boolean} hasCarrierActivationSplit
 * @property {string} compactLabel Cards, lists, and Buyer's Guide rows.
 * @property {string} detailLabel Product modal primary price.
 * @property {string[]} detailNotes Subtle secondary lines for the product modal.
 * @property {string} factsLabel At-a-glance row label.
 * @property {string} factsValue At-a-glance primary price value.
 * @property {string} launchFactsValue At-a-glance launch price when it differs from current.
 * @property {string} carrierNote Carrier-activation note, or empty.
 */

export const availabilityLabels = {
  current: "Latest model",
  discontinued: "Discontinued",
};

export const AVAILABILITY_OPTIONS = [
  { id: "current", label: availabilityLabels.current },
  { id: "discontinued", label: availabilityLabels.discontinued },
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
  hasCarrierActivationSplit: false,
  compactLabel: "",
  detailLabel: "",
  detailNotes: [],
  factsLabel: "",
  factsValue: "",
  launchFactsValue: "",
  carrierNote: "",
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

/**
 * Format a whole US dollar amount as `$1,199 USD`.
 *
 * @param {unknown} amount
 * @returns {string}
 */
export function formatUsdAmount(amount) {
  if (!isStartingPrice(amount)) {
    return "";
  }

  return `${usdFormatter.format(amount)} USD`;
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
 * Format a whole US dollar starting price as `From $1,199 USD`.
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
    const hasCarrierActivationSplit = carrierActivatedPriceUsd != null && carrierActivatedPriceUsd < amount;
    const carrierNote = hasCarrierActivationSplit
      ? `Unlocked launch price · ${formatUsdAmount(carrierActivatedPriceUsd)} with carrier activation`
      : "";

    return {
      amount,
      currentPriceUsd,
      launchPriceUsd: launchPriceUsd ?? amount,
      carrierActivatedPriceUsd,
      isRumored: false,
      isDiscontinued: true,
      priceChangedSinceLaunch: false,
      hasCarrierActivationSplit,
      compactLabel: `Launched at ${amountLabel}`,
      detailLabel: `Launch price: ${amountLabel}`,
      detailNotes: carrierNote ? [carrierNote] : [],
      factsLabel: "Launch price",
      factsValue: amountLabel,
      launchFactsValue: "",
      carrierNote,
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
  const hasCarrierActivationSplit = carrierActivatedPriceUsd != null && carrierActivatedPriceUsd < amount;
  const detailNotes = [];

  if (priceChangedSinceLaunch) {
    detailNotes.push(`Launch price: ${formatUsdAmount(launchPriceUsd)}`);
  }

  let carrierNote = "";
  if (hasCarrierActivationSplit) {
    const carrierAmount = formatUsdAmount(carrierActivatedPriceUsd);
    carrierNote = priceChangedSinceLaunch
      ? `Unlocked · ${carrierAmount} with carrier activation`
      : `Unlocked · Apple advertises ${carrierAmount} with carrier activation`;
    detailNotes.push(carrierNote);
  }

  return {
    amount,
    currentPriceUsd: currentPriceUsd ?? amount,
    launchPriceUsd,
    carrierActivatedPriceUsd,
    isRumored: false,
    isDiscontinued: false,
    priceChangedSinceLaunch,
    hasCarrierActivationSplit,
    compactLabel: `From ${amountLabel}`,
    detailLabel: `From ${amountLabel}`,
    detailNotes,
    factsLabel: "Starting price",
    factsValue: `From ${amountLabel}`,
    launchFactsValue: priceChangedSinceLaunch ? formatUsdAmount(launchPriceUsd) : "",
    carrierNote,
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
