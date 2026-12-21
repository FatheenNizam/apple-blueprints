/**
 * Commercial fields on a Contentful `product` entry.
 * Both are optional. Released products carry them; rumored products omit them.
 *
 * @typedef {"current" | "discontinued"} ProductAvailability
 */

/**
 * Normalized commercial details for a catalog product.
 * Missing or invalid Contentful values become null so the UI can omit them.
 *
 * @typedef {Object} ProductCommercialDetails
 * @property {number | null} startingPrice Whole US dollar starting price.
 * @property {ProductAvailability | null} availability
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

const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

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
 * Read the optional commercial fields from a Contentful product entry.
 * Omitted, null, and invalid values stay null. Callers never render a placeholder.
 *
 * @param {{ fields?: { startingPrice?: unknown, availability?: unknown } } | null | undefined} product
 * @returns {ProductCommercialDetails}
 */
export function getProductCommercialDetails(product) {
  return {
    startingPrice: readStartingPrice(product?.fields?.startingPrice),
    availability: readAvailability(product?.fields?.availability),
  };
}

/**
 * @param {{ fields?: { startingPrice?: unknown } } | null | undefined} product
 * @returns {number | null}
 */
export function getStartingPrice(product) {
  return readStartingPrice(product?.fields?.startingPrice);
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
  if (!isStartingPrice(startingPrice)) {
    return "";
  }

  return `From ${usdFormatter.format(startingPrice)}`;
}

/**
 * @param {{ fields?: { startingPrice?: unknown } } | null | undefined} product
 * @returns {string}
 */
export function formatProductStartingPrice(product) {
  return formatStartingPrice(getStartingPrice(product));
}
