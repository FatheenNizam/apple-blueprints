import { COMPARE_PATH, DEALS_PATH } from "./catalogView.js";
import { getDealSaving } from "./dealPrice.js";
import dealsCatalog from "./data/deals.json" with { type: "json" };
import specsCatalog from "./data/specs.json" with { type: "json" };
import { getFuzzySearchWords, tokenizeSearchText, tokenMatchesHaystack } from "./fuzzySearch.js";
import { getGenerationLineKey, getGenerationNeighbors } from "./generationLineage.js";
import { formatCatalogDate, getProductImageUrl } from "./productFacts.js";
import {
  PRODUCT_LINE_GROUPS,
  getEffectiveProductLine,
  getMainProductLineLabel,
  getProductLineGroup,
} from "./productLineHierarchy.js";
import { getModalSourceEntries, getProductStatusBadge } from "./productModal.js";
import { formatProductDetailPrice, formatUsdAmount, getProductPriceDisplay, getStartingPrice } from "./productPricing.js";
import { productLinePriority } from "./productLinePriority.js";
import {
  formatProductReleaseAge,
  getProductDateValue,
  getProductReleaseCycle,
  parseCatalogDate,
} from "./releaseCycle.js";

export const COMPARE_HEADING = "Compare";
export const COMPARE_INTRO = "Compare Apple products side by side across specs, deals, and Buyer's Guide timing.";
export const COMPARE_MIN_SLOTS = 2;
export const COMPARE_MAX_SLOTS = 3;
export const COMPARE_MOBILE_DEFAULT_SLOTS = COMPARE_MIN_SLOTS;
export const COMPARE_DESKTOP_DEFAULT_SLOTS = COMPARE_MAX_SLOTS;
export const COMPARE_MOBILE_BREAKPOINT_PX = 767;
export const COMPARE_MOBILE_MEDIA_QUERY = `(max-width: ${COMPARE_MOBILE_BREAKPOINT_PX}px)`;
export const COMPARE_QUERY_KEY = "products";

export const COMPARE_PRESET_SPECS = [
  {
    id: "iphones",
    label: "iPhones",
    kind: "lineup",
    picks: [
      { lineKey: "iPhone" },
      { productLine: "iPhone Air" },
      { lineKey: "iPhone", generation: "previous" },
    ],
  },
  {
    id: "macbooks",
    label: "MacBooks",
    kind: "lineup",
    picks: [
      { productLine: "MacBook Air", preferredName: "MacBook Air 13-inch" },
      { productLine: "MacBook Air", preferredName: "MacBook Air 15-inch" },
      { productLine: "MacBook Pro", preferredName: "MacBook Pro 14-inch" },
    ],
  },
  {
    id: "ipads",
    label: "iPads",
    kind: "lineup",
    picks: [
      { productLine: "iPad Air", preferredName: "iPad Air 11-inch" },
      { productLine: "iPad Pro", preferredName: "iPad Pro 11-inch" },
      { productLine: "iPad" },
    ],
  },
  {
    id: "apple-watch",
    label: "Apple Watch",
    kind: "lineup",
    picks: [
      { productLine: "Apple Watch Series" },
      { productLine: "Apple Watch Ultra" },
      { productLine: "Apple Watch SE" },
    ],
  },
  {
    id: "airpods",
    label: "AirPods",
    kind: "lineup",
    picks: [{ productLine: "AirPods" }, { productLine: "AirPods Pro" }, { productLine: "AirPods Max" }],
  },
];

const PRIORITY_INDEX = new Map(productLinePriority.map((line, index) => [line, index]));

export function normalizeCompareSlugs(values, { max = COMPARE_MAX_SLOTS } = {}) {
  const seen = new Set();
  const slugs = [];

  for (const value of values ?? []) {
    const slug = String(value ?? "")
      .trim()
      .toLowerCase();
    if (!slug || seen.has(slug)) {
      continue;
    }

    seen.add(slug);
    slugs.push(slug);
    if (slugs.length >= max) {
      break;
    }
  }

  return slugs;
}

export function parseCompareProductSlugs(search = "") {
  const params = new URLSearchParams(String(search).startsWith("?") ? String(search).slice(1) : search);
  const raw = params.get(COMPARE_QUERY_KEY) || "";
  return normalizeCompareSlugs(raw.split(","));
}

export function serializeCompareSearch(slugs) {
  const normalized = normalizeCompareSlugs(slugs);
  if (normalized.length === 0) {
    return "";
  }

  return `?${COMPARE_QUERY_KEY}=${normalized.join(",")}`;
}

export function buildComparePath(slugs = []) {
  return `${COMPARE_PATH}${serializeCompareSearch(slugs)}`;
}

export function getCompareShareUrl(slugs, origin = "") {
  const base = String(origin || "").replace(/\/$/, "");
  return `${base}${buildComparePath(slugs)}`;
}

export function findCatalogProduct(products, slug) {
  const needle = String(slug || "")
    .trim()
    .toLowerCase();
  if (!needle) {
    return null;
  }

  return (products ?? []).find((product) => String(product?.fields?.slug || "").toLowerCase() === needle) ?? null;
}

export function resolveCompareProducts(products, slugs) {
  return normalizeCompareSlugs(slugs)
    .map((slug) => findCatalogProduct(products, slug))
    .filter(Boolean);
}

function productDateMs(product) {
  return parseCatalogDate(getProductDateValue(product)) ?? 0;
}

function isReleasedProduct(product) {
  return product?.fields?.status === "released";
}

function isCurrentReleased(product) {
  return isReleasedProduct(product) && product?.fields?.availability !== "discontinued";
}

function compareLatestCandidates(left, right) {
  const currentDelta = Number(isCurrentReleased(right)) - Number(isCurrentReleased(left));
  if (currentDelta !== 0) {
    return currentDelta;
  }

  const dateDelta = productDateMs(right) - productDateMs(left);
  if (dateDelta !== 0) {
    return dateDelta;
  }

  return String(left?.fields?.productName || "").localeCompare(String(right?.fields?.productName || ""));
}

function pickLatestProduct(products, predicate) {
  return (
    [...(products ?? [])]
      .filter((product) => isReleasedProduct(product) && predicate(product))
      .sort(compareLatestCandidates)[0] ?? null
  );
}

function findProductByName(products, name) {
  const needle = String(name || "")
    .trim()
    .toLowerCase();
  if (!needle) {
    return null;
  }

  return (
    pickLatestProduct(products, (product) => String(product?.fields?.productName || "").toLowerCase() === needle) ??
    (products ?? []).find((product) => String(product?.fields?.productName || "").toLowerCase() === needle) ??
    null
  );
}

function nameIncludes(product, fragment) {
  return String(product?.fields?.productName || "")
    .toLowerCase()
    .includes(String(fragment || "").toLowerCase());
}

function pickLatestOnLine(products, productLine, preferredName) {
  const onLine = (products ?? []).filter((product) => {
    if (productLine === "iPhone") {
      return getGenerationLineKey(product) === "iPhone";
    }
    return getEffectiveProductLine(product) === productLine;
  });
  if (preferredName) {
    const preferred = pickLatestProduct(
      onLine,
      (product) =>
        nameIncludes(product, preferredName) && !/\bxdr\b|\bproled\b/i.test(product?.fields?.productName || ""),
    );
    if (preferred) {
      return preferred;
    }
  }

  return pickLatestProduct(onLine, (product) => !/\bxdr\b|\bproled\b/i.test(product?.fields?.productName || ""));
}

function pickLatestOnGenerationLine(products, lineKey) {
  return pickLatestProduct(products, (product) => getGenerationLineKey(product) === lineKey);
}

function resolveLineupPick(products, pick) {
  if (!pick) {
    return null;
  }

  if (pick.generation === "previous") {
    const latest = pick.lineKey
      ? pickLatestOnGenerationLine(products, pick.lineKey)
      : pickLatestOnLine(products, pick.productLine, pick.preferredName);
    return latest ? getGenerationNeighbors(latest, products).previous : null;
  }

  if (pick.lineKey) {
    return pickLatestOnGenerationLine(products, pick.lineKey);
  }

  return pickLatestOnLine(products, pick.productLine, pick.preferredName);
}

function resolveLineup(products, spec) {
  const resolved = [];
  const seen = new Set();

  for (const pick of spec.picks ?? []) {
    const product = resolveLineupPick(products, pick);
    const slug = String(product?.fields?.slug || "")
      .trim()
      .toLowerCase();
    if (!product || !slug || seen.has(slug)) {
      continue;
    }
    seen.add(slug);
    resolved.push(product);
  }

  return resolved;
}

function resolvePresetProducts(products, spec) {
  if (!spec) {
    return [];
  }

  if (spec.kind === "lineup") {
    return resolveLineup(products, spec);
  }

  return [];
}

export function resolveComparePresets(products) {
  return COMPARE_PRESET_SPECS.map((spec) => {
    const resolved = resolvePresetProducts(products, spec);
    const slugs = normalizeCompareSlugs(resolved.map((product) => product.fields?.slug));
    if (slugs.length < COMPARE_MAX_SLOTS) {
      return null;
    }

    return {
      id: spec.id,
      label: spec.label,
      slugs,
      products: resolved.slice(0, slugs.length),
    };
  }).filter(Boolean);
}

export function isComparePresetActive(presetSlugs, selectedSlugs, slotCount = COMPARE_MAX_SLOTS) {
  const visibleCount = Math.min(
    COMPARE_MAX_SLOTS,
    Math.max(COMPARE_MIN_SLOTS, Number(slotCount) || COMPARE_MAX_SLOTS),
  );
  const presetVisible = normalizeCompareSlugs(presetSlugs).slice(0, visibleCount);
  const selectedVisible = normalizeCompareSlugs(selectedSlugs).slice(0, visibleCount);
  return (
    presetVisible.length === visibleCount &&
    selectedVisible.length === visibleCount &&
    presetVisible.every((slug, index) => selectedVisible[index] === slug)
  );
}

export function getCompareDefaultSlotCount(isMobile = false) {
  return isMobile ? COMPARE_MOBILE_DEFAULT_SLOTS : COMPARE_DESKTOP_DEFAULT_SLOTS;
}

export function readCompareIsMobileViewport(viewportWindow = globalThis) {
  const mediaWindow = viewportWindow ?? globalThis;
  if (typeof mediaWindow?.matchMedia === "function") {
    return mediaWindow.matchMedia(COMPARE_MOBILE_MEDIA_QUERY).matches;
  }

  const width = Number(mediaWindow?.innerWidth);
  if (Number.isFinite(width) && width > 0) {
    return width <= COMPARE_MOBILE_BREAKPOINT_PX;
  }

  return false;
}

function pickDefaultCompareCompanion(products, selectedSlugs) {
  const excluded = new Set(normalizeCompareSlugs(selectedSlugs, { max: 50 }));
  const isAvailable = (product) => {
    const slug = String(product?.fields?.slug || "")
      .trim()
      .toLowerCase();
    return Boolean(slug) && !excluded.has(slug) && isReleasedProduct(product);
  };

  const namedAir = findProductByName(products, "iPhone Air");
  if (isAvailable(namedAir)) {
    return namedAir;
  }

  const latestAir = pickLatestOnLine(products, "iPhone Air");
  if (isAvailable(latestAir)) {
    return latestAir;
  }

  const previousDefault = findCatalogProduct(products, selectedSlugs[1]);
  const olderGeneration = previousDefault ? getGenerationNeighbors(previousDefault, products).previous : null;
  if (isAvailable(olderGeneration)) {
    return olderGeneration;
  }

  const latestDefault = findCatalogProduct(products, selectedSlugs[0]);
  return getSuggestedCompareProducts(latestDefault, products, { excludeSlugs: selectedSlugs, limit: 1 })[0] ?? null;
}

export function getDefaultCompareSlugs(products, { count = COMPARE_MIN_SLOTS } = {}) {
  const limit = Math.min(COMPARE_MAX_SLOTS, Math.max(COMPARE_MIN_SLOTS, Number(count) || COMPARE_MIN_SLOTS));
  const base = resolveComparePresets(products)[0]?.slugs ?? [];
  if (base.length === 0) {
    return [];
  }

  if (limit <= base.length) {
    return base.slice(0, limit);
  }

  const companion = pickDefaultCompareCompanion(products, base);
  return normalizeCompareSlugs([...base, companion?.fields?.slug].filter(Boolean), { max: limit });
}

function pickPaddedCompareProduct(products, selectedSlugs) {
  const defaults = getDefaultCompareSlugs(products, { count: COMPARE_MAX_SLOTS });
  if (defaults.some((slug) => selectedSlugs.includes(slug))) {
    for (const slug of defaults) {
      if (!selectedSlugs.includes(slug)) {
        const product = findCatalogProduct(products, slug);
        if (product) {
          return product;
        }
      }
    }
  }

  const selected = resolveCompareProducts(products, selectedSlugs);
  for (const product of selected) {
    const suggestions = getSuggestedCompareProducts(product, products, { excludeSlugs: selectedSlugs, limit: 8 });
    const current = suggestions.find(
      (candidate) => candidate?.fields?.status === "released" && candidate?.fields?.availability !== "discontinued",
    );
    if (current) {
      return current;
    }
  }

  for (const slug of defaults) {
    if (!selectedSlugs.includes(slug)) {
      const product = findCatalogProduct(products, slug);
      if (product) {
        return product;
      }
    }
  }

  for (const product of selected) {
    const suggestion = getSuggestedCompareProducts(product, products, { excludeSlugs: selectedSlugs, limit: 1 })[0];
    if (suggestion) {
      return suggestion;
    }
  }

  return (
    (products ?? []).find((product) => {
      const slug = String(product?.fields?.slug || "")
        .trim()
        .toLowerCase();
      return Boolean(slug) && !selectedSlugs.includes(slug) && isReleasedProduct(product);
    }) ?? null
  );
}

export function fitCompareSlugsToCount(products, slugs, count = COMPARE_MIN_SLOTS) {
  const limit = Math.min(COMPARE_MAX_SLOTS, Math.max(COMPARE_MIN_SLOTS, Number(count) || COMPARE_MIN_SLOTS));
  const next = normalizeCompareSlugs(slugs, { max: COMPARE_MAX_SLOTS });
  if (next.length === 0) {
    return getDefaultCompareSlugs(products, { count: limit });
  }

  // Keep a full 3-product selection even when the viewport only shows 2 columns.
  const target = Math.min(COMPARE_MAX_SLOTS, Math.max(limit, next.length));
  while (next.length < target) {
    const companion = pickPaddedCompareProduct(products, next);
    const slug = String(companion?.fields?.slug || "")
      .trim()
      .toLowerCase();
    if (!slug || next.includes(slug)) {
      break;
    }
    next.push(slug);
  }

  return next;
}

export function getSuggestedCompareProducts(product, products, { excludeSlugs = [], limit = 4 } = {}) {
  if (!product) {
    return [];
  }

  const excluded = new Set(normalizeCompareSlugs([product.fields?.slug, ...excludeSlugs], { max: 50 }));
  const suggestions = [];
  const seen = new Set();

  const add = (candidate) => {
    const slug = candidate?.fields?.slug;
    if (!slug || excluded.has(slug) || seen.has(slug)) {
      return;
    }
    seen.add(slug);
    suggestions.push(candidate);
  };

  const neighbors = getGenerationNeighbors(product, products);
  add(neighbors.previous);
  add(neighbors.next);

  const categoryId = getProductLineGroup(getEffectiveProductLine(product))?.id;
  const siblings = [...(products ?? [])]
    .filter((candidate) => {
      if (!isCurrentReleased(candidate)) {
        return false;
      }
      return getProductLineGroup(getEffectiveProductLine(candidate))?.id === categoryId;
    })
    .sort(compareLatestCandidates);

  siblings.forEach(add);
  return suggestions.slice(0, limit);
}

function productMatchesQuery(product, query) {
  const tokens = tokenizeSearchText(query);
  if (tokens.length === 0) {
    return true;
  }

  const haystack = [
    product?.fields?.productName,
    product?.fields?.productLine,
    product?.fields?.slug,
    getMainProductLineLabel(getEffectiveProductLine(product)),
    product?.fields?.status,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const fuzzyWords = getFuzzySearchWords(product);
  return tokens.every((token) => tokenMatchesHaystack(token, haystack, fuzzyWords));
}

function comparePickerProducts(left, right) {
  const leftLine = getEffectiveProductLine(left);
  const rightLine = getEffectiveProductLine(right);
  const leftPriority = PRIORITY_INDEX.get(leftLine) ?? Number.MAX_SAFE_INTEGER;
  const rightPriority = PRIORITY_INDEX.get(rightLine) ?? Number.MAX_SAFE_INTEGER;
  if (leftPriority !== rightPriority) {
    return leftPriority - rightPriority;
  }

  const dateDelta = productDateMs(right) - productDateMs(left);
  if (dateDelta !== 0) {
    return dateDelta;
  }

  return String(left?.fields?.productName || "").localeCompare(String(right?.fields?.productName || ""));
}

export function getComparePickerGroups(products, { query = "", categoryId = null, excludeSlugs = [] } = {}) {
  const excluded = new Set(normalizeCompareSlugs(excludeSlugs, { max: 50 }));
  const filtered = [...(products ?? [])]
    .filter((product) => product?.fields?.slug && !excluded.has(String(product.fields.slug).toLowerCase()))
    .filter((product) => !categoryId || getProductLineGroup(getEffectiveProductLine(product))?.id === categoryId)
    .filter((product) => productMatchesQuery(product, query))
    .sort(comparePickerProducts);

  const groups = PRODUCT_LINE_GROUPS.map((group) => ({
    id: group.id,
    label: group.label,
    products: filtered.filter((product) => getProductLineGroup(getEffectiveProductLine(product))?.id === group.id),
  })).filter((group) => group.products.length > 0);

  const groupedIds = new Set(groups.flatMap((group) => group.products.map((product) => product.fields.slug)));
  const ungrouped = filtered.filter((product) => !groupedIds.has(product.fields.slug));
  if (ungrouped.length > 0) {
    groups.push({ id: "other", label: "Other", products: ungrouped });
  }

  return groups;
}

export function getCompareCategoryOptions() {
  return PRODUCT_LINE_GROUPS.map((group) => ({ id: group.id, label: group.label }));
}

function formatReleaseAgeLabel(product, cycle, now) {
  const status = product?.fields?.status;
  if (status === "rumored") {
    return "Rumored";
  }
  if (status === "announced") {
    return "Announced";
  }

  return cycle?.releaseAgeLabel || formatProductReleaseAge(product, now) || "";
}

function formatReleaseDateLabel(product) {
  const status = product?.fields?.status;
  if (status === "rumored") {
    return "Rumored";
  }

  const released = formatCatalogDate(product?.fields?.releasedDate);
  if (released) {
    return released;
  }

  return formatCatalogDate(getProductDateValue(product));
}

export const COMPARE_SPEC_ROWS = [
  { id: "chip", label: "Chip" },
  { id: "display", label: "Display" },
  { id: "camera", label: "Camera" },
  { id: "battery", label: "Battery" },
  { id: "storage", label: "Memory & Storage" },
  { id: "connectivity", label: "Connectivity & Ports" },
  { id: "design", label: "Design & Weight" },
  { id: "biometrics", label: "Biometrics" },
  { id: "audio", label: "Audio" },
  { id: "health", label: "Health & Fitness" },
];

export const COMPARE_EMPTY_VALUE = "-";

export function getCompareProductSpecs(slug, specs = specsCatalog) {
  const key = String(slug || "")
    .trim()
    .toLowerCase();
  const entry = specs?.[key];
  if (!entry || typeof entry !== "object") {
    return {};
  }

  return COMPARE_SPEC_ROWS.reduce((fields, row) => {
    const value = typeof entry[row.id] === "string" ? entry[row.id].trim() : "";
    if (value) {
      fields[row.id] = value;
    }
    return fields;
  }, {});
}

export function getCatalogStartingPrice(product) {
  const explicit = Number(product?.fields?.price);
  if (Number.isFinite(explicit) && explicit > 0) {
    return explicit;
  }

  return getStartingPrice(product);
}

export function getQualifyingCompareDeal(product, deals = dealsCatalog.deals) {
  const slug = String(product?.fields?.slug || "")
    .trim()
    .toLowerCase();
  const startingPrice = getCatalogStartingPrice(product);
  if (!slug || !Number.isFinite(startingPrice) || startingPrice <= 0) {
    return null;
  }

  const qualifying = (deals ?? [])
    .filter((deal) => String(deal?.productSlug || "").toLowerCase() === slug)
    .filter((deal) => deal?.status === "active" && deal?.inStock && deal?.region === "US")
    .map((deal) => ({
      deal,
      price: Number(deal?.currentPrice),
    }))
    .filter((item) => Number.isFinite(item.price) && item.price < startingPrice)
    .sort((left, right) => left.price - right.price);

  const best = qualifying[0];
  if (!best) {
    return null;
  }

  // The saving is against this listing's own checked price, never against the price of the new model.
  return {
    price: best.price,
    savings: getDealSaving(best.deal),
    deal: best.deal,
    href: DEALS_PATH,
  };
}

export function buildCompareProductModel(product, catalogProducts, now = new Date(), options = {}) {
  if (!product) {
    return null;
  }

  const cycle = getProductReleaseCycle(product, catalogProducts, now);
  const badge = getProductStatusBadge(product, cycle);
  const pricing = getProductPriceDisplay(product);
  const productLine = getEffectiveProductLine(product);
  const sources = getModalSourceEntries(product);
  const specs = getCompareProductSpecs(product.fields?.slug, options.specs ?? specsCatalog);
  const deal = getQualifyingCompareDeal(product, options.deals ?? dealsCatalog.deals);

  return {
    slug: product.fields?.slug || "",
    name: product.fields?.productName || "",
    description: product.fields?.description || "",
    status: product.fields?.status || "",
    imageUrl: getProductImageUrl(product),
    productLine,
    categoryLabel: getMainProductLineLabel(productLine),
    badge,
    priceLabel: product.fields?.status === "rumored" ? "" : formatProductDetailPrice(product),
    priceDisplay: pricing,
    cycle,
    verdict: cycle?.verdict || "",
    verdictLabel: cycle?.verdictLabel || "",
    cycleContext: cycle?.summary?.text || "",
    releaseDateLabel: formatReleaseDateLabel(product),
    releaseAgeLabel: formatReleaseAgeLabel(product, cycle, now),
    announcedDateLabel: formatCatalogDate(product?.fields?.announcedDate),
    features: Array.isArray(product.fields?.features) ? product.fields.features.filter(Boolean) : [],
    sources,
    specs,
    deal,
  };
}

export function buildCompareRows(models) {
  const columns = (models ?? []).filter(Boolean);
  const hasDeals = columns.some((model) => model.deal);
  const hasFeatures = columns.some((model) => model.features?.length);
  const hasSources = columns.some((model) => model.sources?.length);

  return [
    { id: "buyers-guide", label: "Buyer's Guide" },
    hasDeals ? { id: "active-deals", label: "Active Deals" } : null,
    ...COMPARE_SPEC_ROWS.filter((row) => columns.some((model) => model.specs?.[row.id])).map((row) => ({
      id: row.id,
      label: row.label,
    })),
    hasFeatures ? { id: "features", label: "Key Highlights" } : null,
    hasSources ? { id: "sources", label: "Official Sources" } : null,
  ].filter(Boolean);
}

export function replaceCompareSlug(slugs, index, nextSlug, slotCount = COMPARE_MIN_SLOTS) {
  const current = [...(slugs ?? [])];
  while (current.length < slotCount) {
    current.push("");
  }

  const normalizedNext = String(nextSlug || "")
    .trim()
    .toLowerCase();
  if (!normalizedNext) {
    current[index] = "";
    return current.filter(Boolean);
  }

  if (current[index] === normalizedNext) {
    return normalizeCompareSlugs(current);
  }

  const duplicateIndex = current.findIndex((slug, slugIndex) => slugIndex !== index && slug === normalizedNext);
  if (duplicateIndex >= 0) {
    const previous = current[index] || "";
    current[index] = normalizedNext;
    current[duplicateIndex] = previous;
    return normalizeCompareSlugs(current);
  }

  current[index] = normalizedNext;
  return normalizeCompareSlugs(current);
}
