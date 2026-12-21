import { getEffectiveProductLine } from "./productLineHierarchy.js";
import { getProductDateValue, parseCatalogDate } from "./releaseCycle.js";

const HIGH_CHIP_CLASSES = new Set(["high", "pro", "max", "ultra", "xdr"]);

export function extractInchSize(productName = "") {
  const match = String(productName).match(/(\d+(?:\.\d+)?)-inch/i);
  return match ? match[1] : null;
}

export function getChipClass(productName = "") {
  const lower = String(productName).toLowerCase();

  if (/\bproled\b|\bxdr\b/.test(lower)) {
    return "xdr";
  }

  const hasUltra = /\bultra\b/.test(lower);
  const hasMax = /\bmax\b/.test(lower);
  const hasPro = /\bpro\b/.test(lower);

  if ((hasUltra && hasMax) || (hasPro && hasMax) || (hasPro && /\//.test(lower))) {
    return "high";
  }
  if (hasUltra) {
    return "ultra";
  }
  if (hasMax) {
    return "max";
  }
  if (hasPro) {
    return "pro";
  }

  return "base";
}

export function getGenerationLineKey(product) {
  const name = product?.fields?.productName || "";
  const lower = name.toLowerCase();
  const effective = getEffectiveProductLine(product) || "";
  const inch = extractInchSize(name);

  if (effective === "iPhone Pro" || /\biphone\s+\d+\s+pro\b/.test(lower)) {
    return /\bpro max\b/.test(lower) ? "iPhone Pro Max" : "iPhone Pro";
  }

  if (effective === "iPhone") {
    if (/\bmini\b/.test(lower)) {
      return "iPhone mini";
    }
    if (/\bplus\b/.test(lower)) {
      return "iPhone Plus";
    }
    return "iPhone";
  }

  if (effective === "MacBook Pro") {
    return inch ? `MacBook Pro ${inch}-inch` : "MacBook Pro";
  }

  if (effective === "MacBook Air") {
    return `MacBook Air ${inch || "13"}-inch`;
  }

  if (effective === "iPad Pro") {
    if (inch === "12.9" || inch === "13") {
      return "iPad Pro 13-inch";
    }
    if (inch === "11" || inch === "10.5") {
      return "iPad Pro 11-inch";
    }
    return inch ? `iPad Pro ${inch}-inch` : "iPad Pro";
  }

  if (effective === "iPad Air") {
    return `iPad Air ${inch || "11"}-inch`;
  }

  if (effective === "iMac") {
    if (inch === "27") {
      return "iMac 27-inch";
    }
    return `iMac ${inch || "24"}-inch`;
  }

  if (effective === "Apple HomeView" && /\bmax\b/.test(lower)) {
    return "Apple HomeView Max";
  }

  if (effective === "Charging" && /\bmagsafe charger\b/.test(lower)) {
    return "MagSafe Charger";
  }

  return effective || name;
}

export function getProductYear(product) {
  const dateMs = parseCatalogDate(getProductDateValue(product));
  if (dateMs == null) {
    return "";
  }

  return String(new Date(dateMs).getUTCFullYear());
}

function longestCommonPrefix(values = []) {
  if (values.length === 0) {
    return "";
  }

  let prefix = values[0];
  for (const value of values.slice(1)) {
    while (prefix && !value.startsWith(prefix)) {
      prefix = prefix.slice(0, -1);
    }
  }
  return prefix;
}

export function getShortGenerationLabel(productName = "", siblingNames = []) {
  const name = String(productName).trim();
  if (!name) {
    return "";
  }

  const distinctive = name.match(
    /^(?:MacBook (?:Air|Pro)|iPad (?:Pro|Air|mini))(?:\s+\d+(?:\.\d+)?-inch)?\s*\(([^)]+)\)\s*$/i,
  );
  if (distinctive?.[1]) {
    return distinctive[1].trim();
  }

  const iphone = name.match(/^iPhone\s+(.+)$/i);
  if (iphone?.[1]) {
    return iphone[1].trim();
  }

  if (name.length <= 18) {
    return name;
  }

  const names = (siblingNames.length > 0 ? siblingNames : [name]).map((value) => String(value).trim()).filter(Boolean);
  let prefix = longestCommonPrefix(names);
  const boundary = Math.max(prefix.lastIndexOf(" "), prefix.lastIndexOf("("), prefix.lastIndexOf("-"));
  if (prefix.length >= 10 && boundary >= 8) {
    prefix = prefix.slice(0, prefix[boundary] === "(" ? boundary + 1 : boundary).trim();
  }

  if (prefix.length >= 10 && name.startsWith(prefix)) {
    const rest = name
      .slice(prefix.length)
      .replace(/^[\s\-·]+/, "")
      .replace(/^\(/, "")
      .replace(/\)$/, "")
      .trim();
    if (rest && rest.length < name.length) {
      return rest;
    }
  }

  const stripped = name
    .replace(/^MacBook Air \d+(?:\.\d+)?-inch\s*/i, "")
    .replace(/^MacBook Pro \d+(?:\.\d+)?-inch\s*/i, "")
    .replace(/^iPad Pro \d+(?:\.\d+)?-inch\s*/i, "")
    .replace(/^iPad Air \d+(?:\.\d+)?-inch\s*/i, "")
    .replace(/^\(+/, "")
    .replace(/\)+$/, "")
    .trim();

  return stripped || name;
}

export function getOpenGenerationLabel(productName = "") {
  const name = String(productName).trim();
  const sized = name.match(/^(MacBook (?:Air|Pro)|iPad (?:Pro|Air|mini))\s+\d+(?:\.\d+)?-inch\s*(\([^)]+\))\s*$/i);
  if (sized) {
    return `${sized[1]} ${sized[2]}`;
  }
  return name;
}

export function getGenerationChipLabel(productName = "") {
  const parenthetical = String(productName).match(/\((M\d+(?:\s*(?:Pro|Max))?)\)/i);
  if (parenthetical) {
    return parenthetical[1].replace(/\s+/g, " ");
  }

  const chip = String(productName).match(/\b([AM]\d{1,2}(?:\s*Pro)?)\b/i);
  return chip ? chip[1].replace(/\s+/g, " ") : "";
}

export function getComparePillLabel(product, siblingNames = []) {
  const name = product?.fields?.productName || "";
  const year = getProductYear(product);
  const shortName = getShortGenerationLabel(name, siblingNames);
  return year ? `${year} · ${shortName}` : shortName;
}

export function compareGenerationProducts(left, right) {
  const leftDate = parseCatalogDate(getProductDateValue(left)) ?? Number.POSITIVE_INFINITY;
  const rightDate = parseCatalogDate(getProductDateValue(right)) ?? Number.POSITIVE_INFINITY;
  if (leftDate !== rightDate) {
    return leftDate - rightDate;
  }

  const leftName = left.fields?.productName || "";
  const rightName = right.fields?.productName || "";
  if (leftName !== rightName) {
    return leftName < rightName ? -1 : 1;
  }

  const leftSlug = left.fields?.slug || "";
  const rightSlug = right.fields?.slug || "";
  if (leftSlug === rightSlug) {
    return 0;
  }

  return leftSlug < rightSlug ? -1 : 1;
}

function productIdentity(product) {
  return product?.sys?.id || product?.fields?.slug || "";
}

function isSameProduct(left, right) {
  if (!left || !right) {
    return false;
  }

  if (left.sys?.id && right.sys?.id && left.sys.id === right.sys.id) {
    return true;
  }

  return Boolean(left.fields?.slug) && left.fields.slug === right.fields?.slug;
}

function tokenizeName(productName = "") {
  return String(productName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function chipAffinity(currentClass, candidateClass) {
  if (currentClass === candidateClass) {
    return 100;
  }

  if (HIGH_CHIP_CLASSES.has(currentClass) && HIGH_CHIP_CLASSES.has(candidateClass)) {
    return 70;
  }

  return 0;
}

export function scoreGenerationMatch(product, candidate) {
  if (!product || !candidate || isSameProduct(product, candidate)) {
    return Number.NEGATIVE_INFINITY;
  }

  const currentName = product.fields?.productName || "";
  const candidateName = candidate.fields?.productName || "";
  let score = chipAffinity(getChipClass(currentName), getChipClass(candidateName));

  const currentInch = extractInchSize(currentName);
  const candidateInch = extractInchSize(candidateName);
  if (currentInch && candidateInch && currentInch === candidateInch) {
    score += 40;
  }

  const currentTokens = new Set(tokenizeName(currentName));
  tokenizeName(candidateName).forEach((token) => {
    if (currentTokens.has(token)) {
      score += 2;
    }
  });

  return score;
}

export function pickBestGenerationMatch(product, candidates) {
  const eligible = (candidates ?? []).filter((candidate) => candidate && !isSameProduct(product, candidate));
  if (eligible.length === 0) {
    return null;
  }

  return [...eligible].sort((left, right) => {
    const scoreDifference = scoreGenerationMatch(product, right) - scoreGenerationMatch(product, left);
    if (scoreDifference !== 0) {
      return scoreDifference;
    }

    return compareGenerationProducts(left, right);
  })[0];
}

function clusterLineByDate(products) {
  const clusters = [];

  products.forEach((product) => {
    const dateMs = parseCatalogDate(getProductDateValue(product));
    const lastCluster = clusters[clusters.length - 1];

    if (lastCluster && lastCluster.dateMs === dateMs) {
      lastCluster.products.push(product);
      return;
    }

    clusters.push({
      dateMs,
      products: [product],
    });
  });

  return clusters;
}

export function buildGenerationIndex(products) {
  const lines = new Map();

  (products ?? []).forEach((product) => {
    const key = getGenerationLineKey(product);
    if (!key) {
      return;
    }

    if (!lines.has(key)) {
      lines.set(key, []);
    }
    lines.get(key).push(product);
  });

  const index = new Map();
  lines.forEach((lineProducts, key) => {
    const sorted = [...lineProducts].sort(compareGenerationProducts);
    index.set(key, {
      key,
      products: sorted,
      clusters: clusterLineByDate(sorted),
    });
  });

  return index;
}

function findClusterIndex(line, product) {
  return (line?.clusters ?? []).findIndex((cluster) => cluster.products.some((item) => isSameProduct(item, product)));
}

export function getGenerationNeighbors(product, productsOrIndex) {
  if (!product) {
    return { lineKey: "", previous: null, next: null, lineProducts: [] };
  }

  const index = productsOrIndex instanceof Map ? productsOrIndex : buildGenerationIndex(productsOrIndex);
  const lineKey = getGenerationLineKey(product);
  const line = index.get(lineKey);
  const clusterIndex = findClusterIndex(line, product);

  if (!line || clusterIndex < 0) {
    return { lineKey, previous: null, next: null, lineProducts: line?.products ?? [] };
  }

  const previousCluster = line.clusters[clusterIndex - 1] ?? null;
  const nextCluster = line.clusters[clusterIndex + 1] ?? null;

  return {
    lineKey,
    previous: pickBestGenerationMatch(product, previousCluster?.products),
    next: pickBestGenerationMatch(product, nextCluster?.products),
    lineProducts: line.products,
  };
}

export function getDefaultCompareTarget(product, productsOrIndex) {
  const neighbors = getGenerationNeighbors(product, productsOrIndex);
  if (neighbors.previous || neighbors.next) {
    return neighbors.previous ?? neighbors.next;
  }

  return getSameLineProducts(product, productsOrIndex).find((candidate) => !isSameProduct(candidate, product)) ?? null;
}

export function getSameLineProducts(product, productsOrIndex) {
  if (!product) {
    return [];
  }

  const index = productsOrIndex instanceof Map ? productsOrIndex : buildGenerationIndex(productsOrIndex);
  return index.get(getGenerationLineKey(product))?.products ?? [];
}

export function getInlineCompareTargets(product, productsOrIndex) {
  return getSameLineProducts(product, productsOrIndex)
    .filter((candidate) => !isSameProduct(candidate, product))
    .sort((left, right) => compareGenerationProducts(right, left));
}

export function getInlineCompareSelection(product, productsOrIndex, selectedSlug) {
  const targets = getInlineCompareTargets(product, productsOrIndex);
  if (targets.length === 0) {
    return { targets, selected: null };
  }

  const selected =
    targets.find((candidate) => candidate.fields?.slug === selectedSlug) ?? getDefaultCompareTarget(product, productsOrIndex);

  return { targets, selected };
}

export function canCompareProduct(product, productsOrIndex) {
  return getSameLineProducts(product, productsOrIndex).some((candidate) => !isSameProduct(candidate, product));
}

export function getGenerationClusterIndex(product, productsOrIndex) {
  if (!product) {
    return -1;
  }

  const index = productsOrIndex instanceof Map ? productsOrIndex : buildGenerationIndex(productsOrIndex);
  const line = index.get(getGenerationLineKey(product));
  return findClusterIndex(line, product);
}

export function getGenerationDistance(left, right, productsOrIndex) {
  if (!left || !right || getGenerationLineKey(left) !== getGenerationLineKey(right)) {
    return null;
  }

  const index = productsOrIndex instanceof Map ? productsOrIndex : buildGenerationIndex(productsOrIndex);
  const leftIndex = getGenerationClusterIndex(left, index);
  const rightIndex = getGenerationClusterIndex(right, index);
  if (leftIndex < 0 || rightIndex < 0) {
    return null;
  }

  return Math.abs(rightIndex - leftIndex);
}

export function getGenerationStep(product, productsOrIndex, direction, { excludeSlug } = {}) {
  if (!product || !direction) {
    return null;
  }

  const index = productsOrIndex instanceof Map ? productsOrIndex : buildGenerationIndex(productsOrIndex);
  let current = product;
  let guard = 0;

  while (guard < 50) {
    guard += 1;
    const neighbors = getGenerationNeighbors(current, index);
    const candidate = direction === "older" || direction === "previous" ? neighbors.previous : neighbors.next;
    if (!candidate) {
      return null;
    }
    if (!excludeSlug || candidate.fields?.slug !== excludeSlug) {
      return candidate;
    }
    current = candidate;
  }

  return null;
}

export function summarizeGenerationProduct(product) {
  if (!product) {
    return null;
  }

  return {
    id: productIdentity(product),
    slug: product.fields?.slug,
    name: product.fields?.productName,
    year: getProductYear(product),
    status: product.fields?.status,
    lineKey: getGenerationLineKey(product),
  };
}
