// Deterministic matching and price checks. No AI: anything uncertain is left out.
export const MIN_DISCOUNT = 0.05;
export const MAX_AGE_MS = 24 * 60 * 60 * 1000;

const QUALIFIERS = ["pro", "max", "mini", "air", "plus", "se", "ultra", "neo", "xdr", "duo"];
const REJECT = /\b(renewed|refurbished|restored|pre-owned|used|open box|applecare|bundle|compatible with|previous model)\b/;

export function normalize(text) {
  return String(text ?? "")
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/(\d+(?:\.\d+)?)\s*(?:-\s*)?(?:inch(?:es)?\b|["”])/g, "$1-inch ")
    .replace(/[(),;:|[\]/]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** True only when an Amazon title names this exact product. */
export function titleMatches(title, productName) {
  const text = ` ${normalize(title)} `;
  if (!text.startsWith(" apple ") || REJECT.test(text)) return false;

  const detail = normalize(productName.match(/\(([^)]*)\)/)?.[1] ?? "");
  let base = normalize(productName.replace(/\([^)]*\)/g, "")).replace(/^apple /, "");
  const size = base.match(/\b\d+(?:\.\d+)?-inch\b/)?.[0];
  if (size) {
    if (!text.includes(` ${size} `)) return false;
    base = base.replace(size, "").trim();
  }

  const at = text.indexOf(` ${base} `);
  if (at < 0) return false;
  const next = text.slice(at + base.length + 2).split(" ")[0];
  if (QUALIFIERS.includes(next)) return false;

  if (!detail) return true;
  const generation = detail.match(/^(\d+)(?:st|nd|rd|th) generation$/);
  if (generation) return text.includes(` ${detail} `) || text.includes(` ${base} ${generation[1]} `);

  const chips = detail.split(" ").join(" ").match(/\bm\d+(?: (?:pro|max|ultra))?\b|\ba\d+(?: pro)?\b/g);
  if (chips) {
    const found = text.match(/\bm\d+(?: (?:pro|max|ultra)\b)?|\ba\d+(?: pro\b)?/g) ?? [];
    return found.length > 0 && found.every((chip) => chips.includes(chip.trim()));
  }
  return text.includes(` ${detail} `);
}

export function featuredOffer(item) {
  return item?.offersV2?.listings?.find((listing) => listing.isBuyBoxWinner) ?? null;
}

/**
 * Turns an Amazon item into a site deal, or returns { rejected: reason }.
 * `entry` is { asin, productSlug, appleListPrice?, trusted? }.
 */
export function verifyDeal(item, entry, product, now = new Date()) {
  const reject = (reason) => ({ rejected: reason });
  if (!product) return reject("product is not on sale in the catalog");
  if (item?.asin !== entry.asin) return reject("ASIN mismatch");
  if (item.itemInfo?.byLineInfo?.brand?.displayValue !== "Apple") return reject("brand is not Apple");
  const title = item.itemInfo?.title?.displayValue;
  if (REJECT.test(normalize(title))) return reject("not a plain new product");
  // A hand-checked ASIN is trusted for its model; discovered ones must match by title.
  if (!entry.trusted && !titleMatches(title, product.productName)) return reject("title does not match the model");

  const offer = featuredOffer(item);
  if (!offer) return reject("no featured offer");
  if (offer.condition?.value !== "New") return reject("not new");
  if (offer.availability?.type !== "IN_STOCK") return reject("not in stock");
  if (offer.merchantInfo?.name !== "Amazon.com") return reject("not sold by Amazon.com");
  const access = offer.dealDetails?.accessType;
  if (access && access !== "ALL") return reject("members-only price");
  const ends = offer.dealDetails?.endTime ? Date.parse(offer.dealDetails.endTime) : null;
  if (ends && ends <= now.getTime()) return reject("deal has ended");

  const current = offer.price?.money;
  const basis = offer.price?.savingBasis;
  if (current?.currency !== "USD" || !(current.amount > 0)) return reject("no US price");
  if (basis?.savingBasisType !== "LIST_PRICE" || !(basis.money?.amount > 0)) return reject("no list price");
  const listPrice = entry.appleListPrice ?? product.startingPrice;
  if (!(listPrice > 0) || Math.abs(basis.money.amount - listPrice) > 1) {
    return reject("list price does not match Apple's price for a verified configuration");
  }
  const saving = basis.money.amount - current.amount;
  if (saving / basis.money.amount < MIN_DISCOUNT - 1e-9) return reject("discount under 5%");

  const url = new URL(item.detailPageURL);
  if (url.hostname !== "www.amazon.com" || !url.searchParams.get("tag")) return reject("link is not a tagged Amazon link");
  const info = item.itemInfo?.productInfo ?? {};

  return {
    deal: {
      dealId: `amazon-us:${item.asin}`,
      asin: item.asin,
      productSlug: entry.productSlug,
      retailerId: "amazon-us",
      region: "US",
      currency: "USD",
      condition: "new",
      configuration: { summary: [info.size?.displayValue, info.color?.displayValue].filter(Boolean).join(" · ") },
      currentPrice: current.amount,
      referencePrice: basis.money.amount,
      referencePriceSource: "amazon-list-price-matching-apple",
      savingsAmount: Math.round(saving * 100) / 100,
      savingsPercent: Math.round((saving / basis.money.amount) * 1000) / 10,
      directUrl: item.detailPageURL,
      inStock: true,
      featured: true,
      status: "active",
      verifiedAt: now.toISOString(),
      expiresAt: new Date(Math.min(now.getTime() + MAX_AGE_MS, ends ?? Infinity)).toISOString(),
    },
  };
}
