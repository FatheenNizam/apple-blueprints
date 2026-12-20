import { getFuzzySearchWords, tokenMatchesHaystack } from "./fuzzySearch.js";
import { getCatalogProductLineGroups, getProductLineGroup } from "./productLineHierarchy.js";
import { productLinePriority } from "./productLinePriority.js";

export const NEAR_SAME_DAY_WINDOW_DAYS = 21;
export const BUY_NOW_CYCLE_FRACTION = 0.35;
export const CAUTION_CYCLE_FRACTION = 0.75;
export const BUY_NOW_FALLBACK_DAYS = 90;
export const WAIT_RUMOR_WINDOW_DAYS = 90;
export const CAUTION_RUMOR_WINDOW_DAYS = 120;

export const VERDICT_LABELS = {
  buy: "Buy now",
  "mid-cycle": "Mid-cycle",
  caution: "Caution",
  wait: "Wait",
  superseded: "Superseded",
  upcoming: "Upcoming",
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export function parseCatalogDate(value) {
  if (!value) {
    return null;
  }

  const day = String(value).split("T")[0];
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month || !date) {
    return null;
  }

  return Date.UTC(year, month - 1, date);
}

export function startOfUtcDay(now = new Date()) {
  return Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
}

export function daysBetween(fromMs, toMs) {
  if (fromMs == null || toMs == null) {
    return null;
  }

  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

export function formatDayCount(days) {
  if (days == null) {
    return "";
  }

  const absolute = Math.abs(days);
  return absolute === 1 ? "1 day" : `${absolute} days`;
}

export function formatCatalogDate(value) {
  const ms = parseCatalogDate(value);
  if (ms == null) {
    return "";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function getProductDateValue(product) {
  const fields = product?.fields ?? {};
  return fields.releasedDate || fields.announcedDate || fields.rumoredDate || null;
}

export function getVariantStem(productName = "") {
  return productName
    .toLowerCase()
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b\d+(\.\d+)?-inch\b/g, " ")
    .replace(/\bpro max\b/g, "pro")
    .replace(/\b(mini|plus|max)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function generationsCompatible(left, right) {
  const leftGeneration = left?.fields?.generation;
  const rightGeneration = right?.fields?.generation;
  if (leftGeneration == null || rightGeneration == null) {
    return true;
  }

  return leftGeneration === rightGeneration;
}

export function areSiblingVariants(left, right) {
  if (!left || !right) {
    return false;
  }

  if (!generationsCompatible(left, right)) {
    return false;
  }

  const leftStem = getVariantStem(left.fields?.productName);
  const rightStem = getVariantStem(right.fields?.productName);
  return Boolean(leftStem) && leftStem === rightStem;
}

function compareProductsByDateThenName(left, right) {
  const leftDate = parseCatalogDate(getProductDateValue(left)) ?? Number.POSITIVE_INFINITY;
  const rightDate = parseCatalogDate(getProductDateValue(right)) ?? Number.POSITIVE_INFINITY;
  if (leftDate !== rightDate) {
    return leftDate - rightDate;
  }

  return (left.fields?.productName || "").localeCompare(right.fields?.productName || "");
}

function primaryProductScore(product) {
  const name = product?.fields?.productName || "";
  const lower = name.toLowerCase();
  let score = 0;

  if (/\bmax\b/.test(lower)) score += 40;
  if (/\bplus\b/.test(lower)) score += 30;
  if (/\bmini\b/.test(lower)) score += 30;
  if (/\bxdr\b/.test(lower)) score += 20;

  const inch = lower.match(/(\d+(?:\.\d+)?)-inch/);
  if (inch) {
    score += Number(inch[1]);
  }

  return score + name.length / 100;
}

export function pickPrimaryProduct(products) {
  return (
    [...(products ?? [])].sort((left, right) => {
      const scoreDifference = primaryProductScore(left) - primaryProductScore(right);
      if (scoreDifference !== 0) {
        return scoreDifference;
      }

      return (left.fields?.productName || "").localeCompare(right.fields?.productName || "");
    })[0] ?? null
  );
}

function eventDateMs(products) {
  return products.reduce((earliest, product) => {
    const dateMs = parseCatalogDate(getProductDateValue(product));
    if (dateMs == null) {
      return earliest;
    }

    return earliest == null ? dateMs : Math.min(earliest, dateMs);
  }, null);
}

function canJoinReleaseEvent(event, product) {
  const productDate = parseCatalogDate(getProductDateValue(product));
  if (productDate == null || event.dateMs == null) {
    return false;
  }

  const gap = Math.abs(daysBetween(event.dateMs, productDate));
  if (gap === 0) {
    return true;
  }

  if (gap > NEAR_SAME_DAY_WINDOW_DAYS) {
    return false;
  }

  return event.products.some((existing) => areSiblingVariants(existing, product));
}

export function clusterReleaseEvents(products) {
  const sorted = [...(products ?? [])].sort(compareProductsByDateThenName);
  const events = [];

  sorted.forEach((product) => {
    const dateMs = parseCatalogDate(getProductDateValue(product));
    const matchingEvent = [...events].reverse().find((event) => canJoinReleaseEvent(event, product));

    if (matchingEvent) {
      matchingEvent.products.push(product);
      matchingEvent.dateMs = eventDateMs(matchingEvent.products);
      const earliestProduct = [...matchingEvent.products].sort(compareProductsByDateThenName)[0];
      matchingEvent.dateValue = getProductDateValue(earliestProduct) || matchingEvent.dateValue;
      return;
    }

    events.push({
      dateMs,
      dateValue: getProductDateValue(product),
      products: [product],
    });
  });

  return events
    .map((event) => ({
      ...event,
      dateMs: eventDateMs(event.products),
      primaryProduct: pickPrimaryProduct(event.products),
    }))
    .sort((left, right) => (left.dateMs ?? 0) - (right.dateMs ?? 0));
}

export function averageCycleDays(events) {
  const dates = (events ?? []).map((event) => event.dateMs).filter((value) => value != null);
  if (dates.length < 2) {
    return null;
  }

  let total = 0;
  for (let index = 1; index < dates.length; index += 1) {
    const gap = daysBetween(dates[index - 1], dates[index]);
    if (gap == null || gap <= 0) {
      continue;
    }
    total += gap;
  }

  const intervalCount = dates.length - 1;
  return intervalCount > 0 ? Math.round(total / intervalCount) : null;
}

export function getBuyWaitVerdict({ daysSinceRelease, typicalCycleDays, upcomingSuccessor } = {}) {
  const successorStatus = upcomingSuccessor?.status;
  const daysUntilSuccessor = upcomingSuccessor?.daysUntilRelease;

  if (successorStatus === "announced") {
    return "wait";
  }

  if (successorStatus === "rumored" && daysUntilSuccessor != null && daysUntilSuccessor <= WAIT_RUMOR_WINDOW_DAYS) {
    return "wait";
  }

  if (typicalCycleDays != null && daysSinceRelease != null && daysSinceRelease > typicalCycleDays) {
    return "wait";
  }

  if (
    typicalCycleDays != null &&
    daysSinceRelease != null &&
    daysSinceRelease >= typicalCycleDays * CAUTION_CYCLE_FRACTION
  ) {
    return "caution";
  }

  if (successorStatus === "rumored" && daysUntilSuccessor != null && daysUntilSuccessor <= CAUTION_RUMOR_WINDOW_DAYS) {
    return "caution";
  }

  if (typicalCycleDays != null && daysSinceRelease != null) {
    return daysSinceRelease < typicalCycleDays * BUY_NOW_CYCLE_FRACTION ? "buy" : "mid-cycle";
  }

  if (daysSinceRelease != null && daysSinceRelease < BUY_NOW_FALLBACK_DAYS) {
    return "buy";
  }

  return "mid-cycle";
}

function summarizeProduct(product) {
  if (!product) {
    return null;
  }

  return {
    id: product.sys?.id ?? product.fields?.slug,
    slug: product.fields?.slug,
    name: product.fields?.productName,
    productLine: product.fields?.productLine,
    status: product.fields?.status,
    generation: product.fields?.generation ?? null,
    releasedDate: product.fields?.releasedDate ?? null,
    announcedDate: product.fields?.announcedDate ?? null,
    rumoredDate: product.fields?.rumoredDate ?? null,
  };
}

function buildSuccessor(event, nowMs) {
  if (!event) {
    return null;
  }

  const primary = event.primaryProduct;
  const dateValue = getProductDateValue(primary);
  const daysUntilRelease = event.dateMs == null ? null : daysBetween(nowMs, event.dateMs);

  return {
    ...summarizeProduct(primary),
    products: event.products.map(summarizeProduct),
    estimatedDate: dateValue,
    estimatedDateLabel: formatCatalogDate(dateValue),
    daysUntilRelease,
    windowLabel: dateValue ? formatCatalogDate(dateValue) : "Date to be announced",
  };
}

function cycleProgress(daysSinceRelease, typicalCycleDays) {
  if (daysSinceRelease == null) {
    return null;
  }

  if (typicalCycleDays == null || typicalCycleDays <= 0) {
    return {
      daysSinceRelease,
      typicalCycleDays: null,
      ratio: null,
      percent: null,
    };
  }

  const ratio = daysSinceRelease / typicalCycleDays;
  return {
    daysSinceRelease,
    typicalCycleDays,
    ratio,
    percent: Math.max(0, Math.min(100, Math.round(ratio * 100))),
  };
}

export function buildSubLineCycle(productLine, products, now = new Date()) {
  const nowMs = startOfUtcDay(now);
  const lineProducts = (products ?? []).filter((product) => product?.fields?.productLine === productLine);
  const releasedProducts = lineProducts.filter((product) => product.fields?.status === "released");
  const upcomingProducts = lineProducts.filter((product) => ["announced", "rumored"].includes(product.fields?.status));

  const releasedEvents = clusterReleaseEvents(releasedProducts);
  const upcomingEvents = clusterReleaseEvents(upcomingProducts);
  const latestEvent = releasedEvents[releasedEvents.length - 1] ?? null;
  const typicalCycleDays = averageCycleDays(releasedEvents);
  const daysSinceRelease = latestEvent?.dateMs == null ? null : daysBetween(latestEvent.dateMs, nowMs);

  const upcomingSuccessorEvent =
    upcomingEvents.find(
      (event) => latestEvent?.dateMs == null || event.dateMs == null || event.dateMs >= latestEvent.dateMs,
    ) ??
    upcomingEvents[0] ??
    null;
  const upcomingSuccessor = buildSuccessor(upcomingSuccessorEvent, nowMs);
  const verdict = latestEvent
    ? getBuyWaitVerdict({ daysSinceRelease, typicalCycleDays, upcomingSuccessor })
    : upcomingSuccessor
      ? "upcoming"
      : null;

  return {
    productLine,
    group: getProductLineGroup(productLine),
    releasedEvents,
    upcomingEvents,
    latestEvent,
    latestProducts: latestEvent?.products.map(summarizeProduct) ?? [],
    latestProduct: summarizeProduct(latestEvent?.primaryProduct),
    latestReleaseDate: latestEvent?.dateValue ?? null,
    latestReleaseDateLabel: formatCatalogDate(latestEvent?.dateValue),
    daysSinceRelease,
    typicalCycleDays,
    releaseCount: releasedEvents.length,
    upcomingSuccessor,
    verdict,
    verdictLabel: VERDICT_LABELS[verdict] ?? "",
    progress: cycleProgress(daysSinceRelease, typicalCycleDays),
  };
}

export function buildReleaseCycleIndex(products, now = new Date()) {
  const lines = [...new Set((products ?? []).map((product) => product?.fields?.productLine).filter(Boolean))];
  const byLine = new Map();

  lines.forEach((productLine) => {
    byLine.set(productLine, buildSubLineCycle(productLine, products, now));
  });

  return byLine;
}

function findEventForProduct(events, product) {
  const slug = product?.fields?.slug;
  const id = product?.sys?.id;
  return (events ?? []).find((event) =>
    event.products.some((item) => item.sys?.id === id || item.fields?.slug === slug),
  );
}

function joinNames(products) {
  const names = (products ?? []).map((product) => product.name || product.fields?.productName).filter(Boolean);
  if (names.length === 0) {
    return "";
  }
  if (names.length === 1) {
    return names[0];
  }
  if (names.length === 2) {
    return `${names[0]} and ${names[1]}`;
  }

  return `${names.slice(0, -1).join(", ")}, and ${names[names.length - 1]}`;
}

export function getProductReleaseCycle(product, products, now = new Date()) {
  if (!product?.fields?.productLine) {
    return null;
  }

  const index = products instanceof Map ? products : buildReleaseCycleIndex(products, now);
  const cycle = index.get(product.fields.productLine);
  if (!cycle) {
    return null;
  }

  const status = product.fields.status;
  const latestProduct = cycle.latestProduct;
  const isLatestGeneration = Boolean(findEventForProduct([cycle.latestEvent].filter(Boolean), product));
  const isUpcoming = status === "announced" || status === "rumored";
  const isSuperseded = status === "released" && cycle.latestEvent && !isLatestGeneration;

  let kind = "current";
  let verdict = cycle.verdict;
  if (isUpcoming) {
    kind = "upcoming";
    verdict = "upcoming";
  } else if (isSuperseded) {
    kind = "superseded";
    verdict = "superseded";
  }

  return {
    ...cycle,
    kind,
    verdict,
    verdictLabel:
      kind === "superseded" ? `Superseded by ${latestProduct?.name ?? "the latest model"}` : VERDICT_LABELS[verdict],
    isLatestGeneration,
    isSuperseded,
    isUpcoming,
    currentProduct: summarizeProduct(product),
    summary: buildCycleSummary({
      kind,
      cycle,
      product,
      latestProduct,
    }),
  };
}

function buildCycleSummary({ kind, cycle, product, latestProduct }) {
  const daysLabel = cycle.daysSinceRelease == null ? null : formatDayCount(cycle.daysSinceRelease);
  const cycleLabel = cycle.typicalCycleDays == null ? null : formatDayCount(cycle.typicalCycleDays);
  const successor = cycle.upcomingSuccessor;
  const successorName = successor ? joinNames(successor.products) : "";

  if (kind === "superseded") {
    return {
      text: `This model has been replaced. View ${latestProduct?.name ?? "the latest model"} for current buy or wait guidance.`,
      linkProduct: latestProduct,
      linkLabel: latestProduct?.name ?? "the latest model",
    };
  }

  if (kind === "upcoming") {
    if (!latestProduct) {
      return {
        text: `${product.fields.productName} is the first model tracked in this line.`,
        linkProduct: null,
        linkLabel: null,
      };
    }

    return {
      text: `Replaces ${latestProduct.name}, released ${daysLabel} ago.`,
      linkProduct: latestProduct,
      linkLabel: latestProduct.name,
    };
  }

  const sentences = [];
  if (cycle.verdict === "buy") {
    sentences.push("This generation is still early in its refresh cycle.");
  } else if (cycle.verdict === "mid-cycle") {
    sentences.push(
      cycle.typicalCycleDays == null
        ? "This line does not have enough release history for a typical cycle yet."
        : "This generation is in the middle of its refresh cycle.",
    );
  } else if (cycle.verdict === "caution") {
    sentences.push(
      cycle.typicalCycleDays == null
        ? "A successor is rumored within the next few months."
        : "This line is late in its typical refresh cycle.",
    );
  } else if (cycle.verdict === "wait") {
    const successorSoon =
      successor?.status === "announced" ||
      (successor?.daysUntilRelease != null && successor.daysUntilRelease <= WAIT_RUMOR_WINDOW_DAYS);
    sentences.push(successorSoon ? "A successor is expected soon." : "This line is past its typical refresh cycle.");
  }

  if (successor) {
    const timing = successor.estimatedDateLabel ? ` around ${successor.estimatedDateLabel}` : "";
    const statusWord = successor.status === "announced" ? "announced" : "rumored";
    const verb = (successor.products?.length ?? 1) > 1 ? "are" : "is";
    sentences.push(`${successorName} ${verb} ${statusWord}${timing}.`);
  }

  return {
    text: sentences.join(" "),
    linkProduct: successor,
    linkLabel: successorName || null,
  };
}

function compareSubLines(left, right) {
  const indexA = productLinePriority.indexOf(left.productLine);
  const indexB = productLinePriority.indexOf(right.productLine);
  return (indexA === -1 ? Infinity : indexA) - (indexB === -1 ? Infinity : indexB);
}

export function getBuyGuideGroups(products, now = new Date()) {
  const index = buildReleaseCycleIndex(products, now);
  const catalogLines = [...index.keys()];
  const groups = getCatalogProductLineGroups(catalogLines);

  return groups
    .map((group) => ({
      ...group,
      subLines: group.subLines
        .map((productLine) => index.get(productLine))
        .filter((cycle) => cycle?.latestProduct)
        .sort(compareSubLines),
    }))
    .filter((group) => group.subLines.length > 0);
}

function cycleMatchesFilters(cycle, filters, catalogProducts) {
  if (!cycle?.latestProduct) {
    return false;
  }

  if (filters.productLines?.length > 0 && !filters.productLines.includes(cycle.productLine)) {
    return false;
  }

  if (filters.years?.length > 0) {
    const yearMs = parseCatalogDate(cycle.latestReleaseDate);
    const year = yearMs == null ? "" : String(new Date(yearMs).getUTCFullYear());
    if (!filters.years.includes(year)) {
      return false;
    }
  }

  if (filters.statuses?.length > 0) {
    const statuses = new Set([cycle.latestProduct.status, cycle.upcomingSuccessor?.status].filter(Boolean));
    if (!filters.statuses.some((status) => statuses.has(status))) {
      return false;
    }
  }

  if (filters.query?.trim()) {
    const related = (catalogProducts ?? []).filter((product) => product.fields?.productLine === cycle.productLine);
    const haystack = [
      cycle.productLine,
      cycle.latestProduct.name,
      cycle.upcomingSuccessor?.name,
      cycle.verdictLabel,
      ...related.flatMap((product) => [
        product.fields?.productName,
        product.fields?.description,
        product.fields?.status,
        ...(product.fields?.features ?? []),
      ]),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();
    const tokens = filters.query.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const fuzzyWords = [...new Set(related.flatMap((product) => getFuzzySearchWords(product)))];
    if (!tokens.every((token) => tokenMatchesHaystack(token, haystack, fuzzyWords))) {
      return false;
    }
  }

  return true;
}

export function filterBuyGuideGroups(groups, filters, catalogProducts) {
  return (groups ?? [])
    .map((group) => ({
      ...group,
      subLines: group.subLines.filter((cycle) => cycleMatchesFilters(cycle, filters ?? {}, catalogProducts)),
    }))
    .filter((group) => group.subLines.length > 0);
}

export function getBuyGuideResultCount(groups) {
  return (groups ?? []).reduce((total, group) => total + group.subLines.length, 0);
}
