import {
  canCompareProduct,
  getDefaultCompareTarget,
  getGenerationDistance,
  getGenerationLineKey,
  getGenerationNeighbors,
  getProductYear,
  getSameLineProducts,
} from "./generationLineage.js";
import { daysBetween, formatCatalogDate, getProductDateValue, parseCatalogDate } from "./releaseCycle.js";
import { getFuzzySearchWords, tokenMatchesHaystack } from "./fuzzySearch.js";
import { getEffectiveProductLine } from "./productLineHierarchy.js";

export const COMPARE_PARAM = "compare";

export function parseCompareParam(value) {
  if (value == null) {
    return null;
  }

  const raw = String(value).trim();
  if (!raw) {
    return null;
  }

  const [leftSlug = "", rightSlug = ""] = raw.split(",").map((part) => {
    try {
      return decodeURIComponent(part.trim());
    } catch {
      return part.trim();
    }
  });

  if (!leftSlug && !rightSlug) {
    return null;
  }

  return {
    leftSlug: leftSlug || null,
    rightSlug: rightSlug || null,
  };
}

export function serializeCompareParam(leftSlug, rightSlug) {
  const left = leftSlug ? String(leftSlug).trim() : "";
  const right = rightSlug ? String(rightSlug).trim() : "";

  if (!left && !right) {
    return "";
  }

  if (left && right) {
    return `${left},${right}`;
  }

  return left || right;
}

export function readCompareState(search = "") {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  return parseCompareParam(params.get(COMPARE_PARAM));
}

export function writeCompareSearch(search, leftSlug, rightSlug) {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const serialized = serializeCompareParam(leftSlug, rightSlug);

  if (serialized) {
    params.set(COMPARE_PARAM, serialized);
  } else {
    params.delete(COMPARE_PARAM);
  }

  const next = params.toString().replace(/%2C/gi, ",");
  return next ? `?${next}` : "";
}

export function clearCompareSearch(search = "") {
  return writeCompareSearch(search, null, null);
}

export function findProductBySlug(products, slug) {
  if (!slug) {
    return null;
  }

  return (products ?? []).find((product) => product.fields?.slug === slug) ?? null;
}

export function resolveCompareProducts(products, compareState) {
  if (!compareState) {
    return { left: null, right: null };
  }

  return {
    left: findProductBySlug(products, compareState.leftSlug),
    right: findProductBySlug(products, compareState.rightSlug),
  };
}

export function areSameCompareLine(left, right) {
  return Boolean(left && right && getGenerationLineKey(left) === getGenerationLineKey(right));
}

export function normalizeCompareSelection(products, leftSlug, rightSlug) {
  const left = findProductBySlug(products, leftSlug) ?? findProductBySlug(products, rightSlug);
  if (!left || !canCompareProduct(left, products)) {
    return null;
  }

  const right = findProductBySlug(products, rightSlug);
  if (right && right.fields.slug !== left.fields.slug && areSameCompareLine(left, right)) {
    return {
      leftSlug: left.fields.slug,
      rightSlug: right.fields.slug,
    };
  }

  const fallback = getDefaultCompareTarget(left, products);
  if (!fallback) {
    return null;
  }

  return {
    leftSlug: left.fields.slug,
    rightSlug: fallback.fields.slug,
  };
}

export function getCompareLaunchState(product, products) {
  const leftSlug = product?.fields?.slug ?? null;
  const target = getDefaultCompareTarget(product, products);

  return {
    leftSlug,
    rightSlug: target?.fields?.slug ?? null,
  };
}

export function getSiblingCompareTarget(product, products, direction) {
  const neighbors = getGenerationNeighbors(product, products);
  if (direction === "next") {
    return neighbors.next;
  }
  if (direction === "previous") {
    return neighbors.previous;
  }

  return neighbors.previous ?? neighbors.next ?? null;
}

export function swapComparePair(leftSlug, rightSlug) {
  return {
    leftSlug: rightSlug ?? null,
    rightSlug: leftSlug ?? null,
  };
}

export function productMatchesPickerQuery(product, query) {
  const tokens = String(query ?? "")
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);

  if (tokens.length === 0) {
    return true;
  }

  const fields = product?.fields ?? {};
  const haystack = [fields.productName, fields.productLine, getEffectiveProductLine(product), fields.status, fields.slug]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
  const fuzzyWords = getFuzzySearchWords(product);

  return tokens.every((token) => tokenMatchesHaystack(token, haystack, fuzzyWords));
}

export function filterCatalogForPicker(products, query, { excludeSlug, lineKey } = {}) {
  return (products ?? [])
    .filter((product) => product.fields?.slug && product.fields.slug !== excludeSlug)
    .filter((product) => !lineKey || getGenerationLineKey(product) === lineKey)
    .filter((product) => productMatchesPickerQuery(product, query))
    .sort((left, right) => {
      const leftDate = getProductDateValue(left) || "";
      const rightDate = getProductDateValue(right) || "";
      if (leftDate !== rightDate) {
        return rightDate.localeCompare(leftDate);
      }
      return (left.fields?.productName || "").localeCompare(right.fields?.productName || "");
    });
}

export function getSameLinePickerProducts(product, products) {
  return getSameLineProducts(product, products);
}

export function formatGenerationGap(leftProduct, rightProduct, products) {
  const newerSide = getNewerCompareSide(leftProduct, rightProduct);
  const newer = newerSide === "right" ? rightProduct : leftProduct;
  const older = newerSide === "right" ? leftProduct : rightProduct;
  const distance = getGenerationDistance(leftProduct, rightProduct, products);
  const timeGap = formatReleaseGap(older, newer);
  if (distance == null && !timeGap) {
    return "";
  }

  const generationLabel =
    distance == null ? "" : distance === 1 ? "1 generation apart" : `${distance} generations apart`;
  return [generationLabel, timeGap].filter(Boolean).join(" · ");
}

export function getNewerCompareSide(leftProduct, rightProduct) {
  const leftDate = getProductDateValue(leftProduct) || "";
  const rightDate = getProductDateValue(rightProduct) || "";
  if (!leftDate && !rightDate) {
    return "left";
  }
  return rightDate > leftDate ? "right" : "left";
}

export function formatReleaseGap(leftProduct, rightProduct) {
  const leftMs = parseCatalogDate(getProductDateValue(leftProduct));
  const rightMs = parseCatalogDate(getProductDateValue(rightProduct));
  if (leftMs == null || rightMs == null) {
    return "";
  }

  const days = daysBetween(leftMs, rightMs);
  if (days == null) {
    return "";
  }
  if (days === 0) {
    return "Released the same day";
  }

  const absoluteDays = Math.abs(days);
  const newer = days > 0;
  let amount;

  if (absoluteDays < 14) {
    amount = absoluteDays === 1 ? "1 day" : `${absoluteDays} days`;
  } else if (absoluteDays < 60) {
    const weeks = Math.max(2, Math.round(absoluteDays / 7));
    amount = weeks === 1 ? "1 week" : `${weeks} weeks`;
  } else if (absoluteDays < 730) {
    const months = Math.max(2, Math.round(absoluteDays / 30.44));
    amount = months === 1 ? "1 month" : `${months} months`;
  } else {
    const years = Math.max(2, Math.round(absoluteDays / 365.25));
    amount = years === 1 ? "1 year" : `${years} years`;
  }

  return newer ? `${amount} newer` : `${amount} older`;
}

export function getProductReleaseDateLabel(product) {
  const value = getProductDateValue(product);
  return value ? formatCatalogDate(value) : "Date to be announced";
}

export function getPickerYearLabel(product) {
  return getProductYear(product);
}

export function getOfficialSource(product) {
  const sources = product?.fields?.sources ?? [];
  if (!Array.isArray(sources) || sources.length === 0) {
    return null;
  }

  const normalized = sources
    .map((source) => ({
      title: source?.fields?.title || source?.fields?.name || "Source",
      url: source?.fields?.url || source?.fields?.link || "",
    }))
    .filter((source) => source.url);

  if (normalized.length === 0) {
    return null;
  }

  return (
    normalized.find((source) => /apple\.com/i.test(source.url) || /^apple$/i.test(source.title)) ?? normalized[0]
  );
}

export function getProductImageUrl(product) {
  const url = product?.fields?.images?.[0]?.fields?.file?.url;
  if (!url) {
    return null;
  }

  return url.startsWith("//") ? `https:${url}` : url;
}

export function createCompareSession(initial = {}) {
  let leftSlug = initial.leftSlug ?? null;
  let rightSlug = initial.rightSlug ?? null;
  let isOpen = Boolean(initial.isOpen);
  let search = initial.search ?? "";

  return {
    getState() {
      return { leftSlug, rightSlug, isOpen, search };
    },
    open({ leftSlug: nextLeft, rightSlug: nextRight, pathname = "/" } = {}) {
      leftSlug = nextLeft ?? leftSlug;
      rightSlug = nextRight ?? rightSlug;
      isOpen = true;
      search = writeCompareSearch("", leftSlug, rightSlug);
      return { pathname, search, leftSlug, rightSlug, isOpen };
    },
    selectLeft(slug) {
      leftSlug = slug ?? null;
      search = writeCompareSearch(search, leftSlug, rightSlug);
      return this.getState();
    },
    selectRight(slug) {
      rightSlug = slug ?? null;
      search = writeCompareSearch(search, leftSlug, rightSlug);
      return this.getState();
    },
    swap() {
      const swapped = swapComparePair(leftSlug, rightSlug);
      leftSlug = swapped.leftSlug;
      rightSlug = swapped.rightSlug;
      search = writeCompareSearch(search, leftSlug, rightSlug);
      return this.getState();
    },
    close() {
      isOpen = false;
      search = clearCompareSearch(search);
      return this.getState();
    },
    loadFromSearch(nextSearch) {
      search = nextSearch || "";
      const parsed = readCompareState(search);
      isOpen = Boolean(parsed);
      leftSlug = parsed?.leftSlug ?? null;
      rightSlug = parsed?.rightSlug ?? null;
      return this.getState();
    },
  };
}
