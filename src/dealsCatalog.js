import { getProductReleaseCycle } from "./releaseCycle.js";
import { getProductCategoryId } from "./exploreCatalog.js";
import { getFuzzySearchWords, tokenMatchesHaystack } from "./fuzzySearch.js";
import { dateFormatter } from "./dateFormat.js";

export const DEALS_HEADING = "Deals";
export const DEALS_INTRO =
  "See verified Apple deals with the current price, the original price, and whether now is a good time to buy.";
export const DEALS_PATH = "/deals";

export const DEAL_CONDITIONS = [
  { id: "new", label: "New" },
  { id: "refurbished", label: "Refurbished" },
  { id: "open-box", label: "Open-Box" },
];

export const DEAL_SORTS = [
  { id: "relevance", label: "Relevance" },
  { id: "savings-amount", label: "Biggest savings ($)" },
  { id: "savings-percent", label: "Biggest discount (%)" },
  { id: "price", label: "Lowest price" },
  { id: "verified", label: "Most recently verified" },
];

export const DEAL_PRICE_RANGES = [
  { id: "any", label: "Any price", min: 0, max: Number.POSITIVE_INFINITY },
  { id: "under-300", label: "Under $300", min: 0, max: 299.99 },
  { id: "300-699", label: "$300 to $699", min: 300, max: 699.99 },
  { id: "700-1199", label: "$700 to $1,199", min: 700, max: 1199.99 },
  { id: "1200-up", label: "$1,200 and up", min: 1200, max: Number.POSITIVE_INFINITY },
];

export const BUY_GUIDE_SCORES = {
  buy: 100,
  "mid-cycle": 80,
  caution: 50,
  wait: 20,
  superseded: 10,
  upcoming: 0,
  rumored: 0,
  announced: 0,
};

export function createDefaultDealFilters() {
  return {
    query: "",
    category: "",
    retailer: "",
    condition: "",
    priceRange: "any",
    region: "US",
    sort: "relevance",
  };
}

export function parseDealSearchParams(search = "") {
  const params = new URLSearchParams(String(search).startsWith("?") ? String(search).slice(1) : search);
  const defaults = createDefaultDealFilters();
  // Links saved from the old view tabs keep their ordering.
  const legacySort = { latest: "verified", "best-discounts": "savings-percent" }[params.get("tab")];
  const sort = DEAL_SORTS.some((item) => item.id === params.get("sort"))
    ? params.get("sort")
    : legacySort ?? defaults.sort;
  const priceRange = DEAL_PRICE_RANGES.some((item) => item.id === params.get("price"))
    ? params.get("price")
    : defaults.priceRange;
  const condition = DEAL_CONDITIONS.some((item) => item.id === params.get("condition"))
    ? params.get("condition")
    : "";
  const region = params.get("region") === "CA" ? "CA" : "US";

  return {
    query: params.get("q") || "",
    category: params.get("category") || "",
    retailer: params.get("retailer") || "",
    condition,
    priceRange,
    region,
    sort,
  };
}

export function serializeDealSearchParams(filters) {
  const defaults = createDefaultDealFilters();
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.retailer) params.set("retailer", filters.retailer);
  if (filters.condition) params.set("condition", filters.condition);
  if (filters.priceRange && filters.priceRange !== defaults.priceRange) params.set("price", filters.priceRange);
  if (filters.region && filters.region !== defaults.region) params.set("region", filters.region);
  if (filters.sort && filters.sort !== defaults.sort) params.set("sort", filters.sort);
  const query = params.toString();
  return query ? `?${query}` : "";
}

export function formatDealPriceAmount(amount, currency = "USD") {
  if (amount == null || !Number.isFinite(Number(amount))) {
    return "";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: Number(amount) % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

export function formatDealPrice(amount, currency = "USD") {
  return formatDealPriceAmount(amount, currency);
}

const RETAILER_SHORT_NAMES = {
  "apple-refurbished-us": "Apple",
  "best-buy-us": "Best Buy",
  "amazon-us": "Amazon",
  "bhphoto-us": "B&H",
  "adorama-us": "Adorama",
  "walmart-us": "Walmart",
  "target-us": "Target",
};

export function getRetailerShortName(retailer) {
  if (!retailer) {
    return "the store";
  }
  return RETAILER_SHORT_NAMES[retailer.retailerId] || retailer.displayName || "the store";
}

export function retailerCommunicatesCondition(retailerName, condition) {
  const name = String(retailerName || "").toLowerCase();
  if (!name || !condition) {
    return false;
  }
  if (condition === "refurbished") {
    return name.includes("refurb");
  }
  if (condition === "open-box") {
    return /open[-\s]?box/.test(name);
  }
  if (condition === "new") {
    return /\bnew\b/.test(name);
  }
  return false;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function productNameCore(productName) {
  return String(productName || "")
    .replace(/\s*\([^)]*\)\s*$/, "")
    .trim();
}

function configurationNamePrefixes(productName) {
  const name = String(productName || "").trim();
  if (!name) {
    return [];
  }

  const withoutGeneration = productNameCore(name);
  const prefixes = new Set([name, withoutGeneration, `Apple ${name}`, `Apple ${withoutGeneration}`]);
  const sizeMatch = withoutGeneration.match(/^(.+?)\s+(\d+(?:\.\d+)?-inch)$/i);
  if (sizeMatch) {
    prefixes.add(`${sizeMatch[2]} ${sizeMatch[1]}`);
  }

  const ordinal = name.match(/\((\d+)(?:st|nd|rd|th)\s+generation\)/i);
  if (ordinal) {
    prefixes.add(`${withoutGeneration} ${ordinal[1]}`);
    prefixes.add(`${name} ${ordinal[1]}`);
  }

  return [...prefixes].filter(Boolean).sort((left, right) => right.length - left.length);
}

function stripRepeatedProductName(text, productName) {
  const cores = [...new Set([productNameCore(productName), productNameCore(productName).replace(/^Apple\s+/i, "")])]
    .filter((core) => core.length >= 3)
    .sort((left, right) => right.length - left.length);

  let next = text;
  for (const core of cores) {
    const pattern = new RegExp(`(?:^|\\s)${escapeRegExp(core)}(?=\\s|$|[-–,])`, "i");
    if (pattern.test(next)) {
      next = next.replace(pattern, " ").replace(/\s+/g, " ").trim();
      break;
    }
  }
  return next;
}

export function formatDealConfiguration(summary, productName) {
  let text = String(summary || "").trim();
  if (!text) {
    return "";
  }

  text = text.replace(/^refurbished\s+/i, "");
  for (const prefix of configurationNamePrefixes(productName)) {
    const pattern = new RegExp(`^${escapeRegExp(prefix)}(?:\\s*[-–—, :]\\s*|\\s+)`, "i");
    if (pattern.test(text)) {
      text = text.replace(pattern, "");
      break;
    }
  }

  text = stripRepeatedProductName(text, productName);

  return text
    .replace(/^(\d+(?:\.\d+)?-inch)\s+/i, "$1 · ")
    .replace(/\bGPS\+Cellular\b/gi, "GPS + Cellular")
    .replace(/\bWi-Fi\+Cellular\b/gi, "Wi-Fi + Cellular")
    .replace(/\bEthernet-\s+/gi, "Ethernet · ")
    .replace(/\s+[-–—]\s+/g, " · ")
    .replace(/,\s+/g, " · ")
    .replace(/(?:\s*·\s*){2,}/g, " · ")
    .replace(/^\s*·\s*|\s*·\s*$/g, "")
    .trim();
}

export function formatCompactVerifiedAge(verifiedAt, now = Date.now()) {
  const date = verifiedAt instanceof Date ? verifiedAt : new Date(verifiedAt);
  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const elapsedMs = Math.max(0, now - date.getTime());
  const minutes = Math.floor(elapsedMs / 60000);
  if (minutes < 60) {
    return `Verified ${Math.max(1, minutes)}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `Verified ${hours}h ago`;
  }

  return `Verified ${Math.floor(hours / 24)}d ago`;
}

export function formatVerifiedAt(verifiedAt) {
  if (!verifiedAt) {
    return { relative: "", exact: "" };
  }

  const date = new Date(verifiedAt);
  if (Number.isNaN(date.getTime())) {
    return { relative: "", exact: "" };
  }

  return {
    relative: new Intl.RelativeTimeFormat("en-US", { numeric: "auto" }).format(
      Math.round((date.getTime() - Date.now()) / 36e5),
      "hour",
    ),
    exact: dateFormatter({
      dateStyle: "medium",
      timeStyle: "short",
    }).format(date),
  };
}

export function getBuyGuideScore(verdict) {
  return BUY_GUIDE_SCORES[verdict] ?? 0;
}

export function getDealRelevanceScore(deal, cycle) {
  const savingsAmount = Number(deal?.savingsAmount) || 0;
  const savingsPercent = Number(deal?.savingsPercent) || 0;
  const guideScore = getBuyGuideScore(cycle?.verdict);
  return savingsAmount * 0.35 + savingsPercent * 8 + guideScore;
}

export function matchesDealQuery(product, deal, query) {
  const tokens = String(query || "").trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const haystack = `${product?.fields?.productName || ""} ${deal?.configuration?.summary || ""}`.toLowerCase();
  const words = getFuzzySearchWords(product);
  return tokens.every((token) => tokenMatchesHaystack(token, haystack, words));
}

export function filterDeals(deals, filters, { productsBySlug, cycleIndex } = {}) {
  const range = DEAL_PRICE_RANGES.find((item) => item.id === filters.priceRange) ?? DEAL_PRICE_RANGES[0];

  return (deals ?? []).filter((deal) => {
    if (deal.status !== "active" || !deal.inStock) {
      return false;
    }
    if (filters.region && deal.region !== filters.region) {
      return false;
    }
    if (filters.retailer && deal.retailerId !== filters.retailer) {
      return false;
    }
    if (filters.condition && deal.condition !== filters.condition) {
      return false;
    }
    if (deal.currentPrice < range.min || deal.currentPrice > range.max) {
      return false;
    }
    if (filters.category) {
      const product = productsBySlug?.get(deal.productSlug);
      if (!product || getProductCategoryId(product) !== filters.category) {
        return false;
      }
    }
    return matchesDealQuery(productsBySlug?.get(deal.productSlug), deal, filters.query);
  });
}

export function sortDeals(deals, sort, { productsBySlug, catalogProducts } = {}) {
  const items = [...(deals ?? [])];
  const cycleFor = (deal) => {
    const product = productsBySlug?.get(deal.productSlug);
    return product ? getProductReleaseCycle(product, catalogProducts) : null;
  };

  // Worked out once per deal: sorting compares each deal many times.
  const scores = new Map();
  const scoreFor = (deal) => {
    if (!scores.has(deal)) {
      scores.set(deal, getDealRelevanceScore(deal, cycleFor(deal)));
    }
    return scores.get(deal);
  };

  items.sort((left, right) => {
    if (sort === "savings-amount") {
      return right.savingsAmount - left.savingsAmount || right.savingsPercent - left.savingsPercent;
    }
    if (sort === "savings-percent") {
      return right.savingsPercent - left.savingsPercent || right.savingsAmount - left.savingsAmount;
    }
    if (sort === "price") {
      return left.currentPrice - right.currentPrice || right.savingsAmount - left.savingsAmount;
    }
    if (sort === "verified") {
      return String(right.verifiedAt).localeCompare(String(left.verifiedAt));
    }

    return scoreFor(right) - scoreFor(left) || right.savingsAmount - left.savingsAmount;
  });

  return items;
}

// One card per model, in the order each model first appears. The card leads with the
// lowest price, or with the biggest saving when the list is sorted by savings.
export function groupDealsByProduct(sortedDeals, sort) {
  const groups = new Map();
  for (const deal of sortedDeals ?? []) {
    if (!groups.has(deal.productSlug)) groups.set(deal.productSlug, []);
    groups.get(deal.productSlug).push(deal);
  }
  return [...groups].map(([productSlug, deals]) => {
    const options = [...deals].sort((left, right) => left.currentPrice - right.currentPrice);
    const lead = sort === "savings-amount" || sort === "savings-percent" ? deals[0] : options[0];
    const fromPrice = lead === options[0] && options.at(-1).currentPrice > lead.currentPrice;
    return { productSlug, lead, options, fromPrice };
  });
}

export function getBestDiscounts(groups, limit = 10) {
  const best = (group) => Math.max(...group.options.map((deal) => Number(deal.savingsPercent) || 0));
  return [...groups]
    .sort((left, right) => best(right) - best(left))
    .slice(0, limit)
    .map((group) => {
      const deal = [...group.options].sort((left, right) => right.savingsPercent - left.savingsPercent)[0];
      return { productSlug: group.productSlug, deal };
    });
}

export function getActiveDealChips(filters, retailers = []) {
  const chips = [];
  if (filters.category) {
    chips.push({ id: `category-${filters.category}`, type: "category", label: filters.category });
  }
  if (filters.retailer) {
    const retailer = retailers.find((item) => item.retailerId === filters.retailer);
    chips.push({ id: `retailer-${filters.retailer}`, type: "retailer", label: retailer?.displayName || filters.retailer });
  }
  if (filters.condition) {
    const condition = DEAL_CONDITIONS.find((item) => item.id === filters.condition);
    chips.push({ id: `condition-${filters.condition}`, type: "condition", label: condition?.label || filters.condition });
  }
  if (filters.priceRange && filters.priceRange !== "any") {
    const range = DEAL_PRICE_RANGES.find((item) => item.id === filters.priceRange);
    chips.push({ id: `price-${filters.priceRange}`, type: "priceRange", label: range?.label || filters.priceRange });
  }
  if (filters.region && filters.region !== "US") {
    chips.push({ id: `region-${filters.region}`, type: "region", label: filters.region });
  }
  return chips;
}

export function buildDealsPath(filters, pathname = DEALS_PATH) {
  return `${pathname}${serializeDealSearchParams(filters)}`;
}
