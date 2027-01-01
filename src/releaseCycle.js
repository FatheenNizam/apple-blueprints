import { getFuzzySearchWords, tokenMatchesHaystack } from "./fuzzySearch.js";
import { formatProductStartingPrice, getAvailability, getStartingPrice } from "./productPricing.js";
import { getCatalogProductLineGroups, getEffectiveProductLine, getProductLineGroup } from "./productLineHierarchy.js";
import { productLinePriority } from "./productLinePriority.js";
import { dateFormatter } from "./dateFormat.js";

export const NEAR_SAME_DAY_WINDOW_DAYS = 21;
export const BUY_NOW_CYCLE_FRACTION = 0.35;
export const CAUTION_CYCLE_FRACTION = 0.75;
export const BUY_NOW_FALLBACK_DAYS = 90;
export const WAIT_RUMOR_WINDOW_DAYS = 90;
export const CAUTION_RUMOR_WINDOW_DAYS = 120;
// With no update history and no expected date, only an old model is worth holding off on.
export const UNDATED_RUMOR_MIN_AGE_DAYS = 365;

export const VERDICT_LABELS = {
  buy: "Good to buy",
  "mid-cycle": "Still a good pick",
  caution: "Maybe wait",
  wait: "Worth waiting",
  superseded: "Newer model out",
  upcoming: "Coming soon",
  rumored: "Rumored",
  announced: "Announced",
};

// Lines Apple ended and continued under another name.
const REPLACEMENT_LINES = { "iPhone SE": "iPhone e" };

function isDiscontinuedProduct(product) {
  return product?.fields?.status === "released" && getAvailability(product) === "discontinued";
}

function findReplacement(productLine, products) {
  const replacementLine = REPLACEMENT_LINES[productLine];
  if (!replacementLine) {
    return null;
  }

  const released = (products ?? []).filter(
    (product) => product.fields?.status === "released" && getEffectiveProductLine(product) === replacementLine,
  );
  const latest = clusterReleaseEvents(released).at(-1)?.primaryProduct;
  return latest && !isDiscontinuedProduct(latest) ? summarizeProduct(latest) : null;
}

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

export function formatFriendlyAge(days) {
  if (days == null) {
    return "";
  }

  const absolute = Math.abs(days);
  if (absolute === 0) {
    return "today";
  }
  if (absolute === 1) {
    return "yesterday";
  }
  if (absolute < 14) {
    return `${absolute} days ago`;
  }
  if (absolute < 60) {
    const weeks = Math.max(2, Math.round(absolute / 7));
    return weeks === 1 ? "1 week ago" : `${weeks} weeks ago`;
  }
  if (absolute < 730) {
    const months = Math.max(2, Math.round(absolute / 30.44));
    return months === 1 ? "1 month ago" : `${months} months ago`;
  }

  const years = Math.max(2, Math.round(absolute / 365.25));
  return years === 1 ? "1 year ago" : `${years} years ago`;
}

export function getCalendarAgeParts(fromMs, toMs) {
  if (fromMs == null || toMs == null) {
    return null;
  }

  const from = new Date(Math.min(fromMs, toMs));
  const to = new Date(Math.max(fromMs, toMs));
  let years = to.getUTCFullYear() - from.getUTCFullYear();
  let months = to.getUTCMonth() - from.getUTCMonth();
  let days = to.getUTCDate() - from.getUTCDate();

  if (days < 0) {
    months -= 1;
    const previousMonthLastDay = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), 0)).getUTCDate();
    days += previousMonthLastDay;
  }

  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years,
    months,
    days,
    totalMonths: years * 12 + months,
    totalDays: daysBetween(Math.min(fromMs, toMs), Math.max(fromMs, toMs)),
    future: toMs < fromMs,
  };
}

function formatYearMonthAge(years, months) {
  const parts = [];
  if (years > 0) {
    parts.push(years === 1 ? "1 year" : `${years} years`);
  }
  if (months > 0) {
    parts.push(months === 1 ? "1 month" : `${months} months`);
  }
  return parts.join(", ");
}

export function formatCalendarDuration(fromMs, toMs) {
  const parts = getCalendarAgeParts(fromMs, toMs);
  if (!parts) {
    return "";
  }

  if (parts.totalDays === 0) {
    return "Today";
  }

  if (parts.totalDays === 1) {
    return "1 day";
  }

  if (parts.totalDays < 14) {
    return `${parts.totalDays} days`;
  }

  if (parts.totalMonths < 2 && parts.totalDays < 60) {
    const weeks = Math.max(2, Math.round(parts.totalDays / 7));
    return weeks === 1 ? "1 week" : `${weeks} weeks`;
  }

  if (parts.totalMonths < 12) {
    const months = Math.max(1, parts.totalMonths);
    return months === 1 ? "1 month" : `${months} months`;
  }

  return formatYearMonthAge(parts.years, parts.months) || `${parts.totalMonths} months`;
}

export function formatProductReleaseAge(product, now = new Date()) {
  const fromMs = parseCatalogDate(getProductDateValue(product));
  if (fromMs == null) {
    return "";
  }

  return formatCalendarDuration(fromMs, startOfUtcDay(now));
}

export function formatCameOutCalendar(fromMs, toMs) {
  const duration = formatCalendarDuration(fromMs, toMs);
  if (!duration) {
    return "";
  }
  if (duration === "Today") {
    return "Came out today";
  }
  if (duration === "1 day") {
    return "Came out yesterday";
  }
  return `Came out ${duration} ago`;
}

export function formatCameOut(days) {
  const age = formatFriendlyAge(days);
  return age ? `Came out ${age}` : "";
}

export function formatFriendlyCycle(days) {
  if (days == null || days <= 0) {
    return "";
  }

  const months = days / 30.44;
  if (months >= 10.5 && months <= 13.5) {
    return "usually updates about once a year";
  }
  if (months >= 5.5 && months <= 6.5) {
    return "usually updates about every 6 months";
  }
  if (months >= 22 && months <= 26) {
    return "usually updates about every 2 years";
  }
  if (months < 18) {
    const roundedMonths = Math.max(1, Math.round(months));
    return roundedMonths === 1
      ? "usually updates about once a month"
      : `usually updates about every ${roundedMonths} months`;
  }

  const years = Math.max(2, Math.round(days / 365.25));
  return `usually updates about every ${years} years`;
}

export function formatTimingLine(daysSinceRelease, typicalCycleDays) {
  const cameOut = formatCameOut(daysSinceRelease);
  if (!cameOut) {
    return "";
  }

  const cycle = formatFriendlyCycle(typicalCycleDays);
  if (cycle) {
    return `${cameOut} · ${cycle}`;
  }

  if ((daysSinceRelease ?? 0) < 730) {
    return `${cameOut} · first generation, so there's no track record yet`;
  }

  return cameOut;
}

export function formatCatalogDate(value) {
  const ms = parseCatalogDate(value);
  if (ms == null) {
    return "";
  }

  return dateFormatter({
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function formatCatalogMonthYear(value) {
  const ms = parseCatalogDate(value);
  if (ms == null) {
    return "";
  }

  return dateFormatter({
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

export function formatCatalogMonthShort(value) {
  const ms = typeof value === "number" ? value : parseCatalogDate(value);
  if (ms == null) {
    return "";
  }

  return dateFormatter({
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

function addUtcDays(ms, days) {
  return ms + days * MS_PER_DAY;
}

function timelinePercent(startMs, endMs, valueMs) {
  if (startMs == null || endMs == null || valueMs == null) {
    return 0;
  }

  const span = Math.max(endMs - startMs, MS_PER_DAY);
  return Math.max(0, Math.min(100, ((valueMs - startMs) / span) * 100));
}

function placeTimelineNodes(startMs, endMs, nodes) {
  return nodes
    .filter((node) => node && node.ms != null)
    .map((node) => ({
      ...node,
      percent: timelinePercent(startMs, endMs, node.ms),
    }))
    .sort((left, right) => left.percent - right.percent || left.ms - right.ms);
}

export function buildReleaseTimeline({ kind, product, cycle, now = new Date() } = {}) {
  if (!cycle) {
    return null;
  }

  const nowMs = startOfUtcDay(now);
  const latestMs = parseCatalogDate(cycle.latestReleaseDate);
  const productMs = parseCatalogDate(getProductDateValue(product));
  const successor = cycle.upcomingSuccessor;
  const successorMs = parseCatalogDate(successor?.estimatedDate);

  if (kind === "superseded") {
    const startMs = productMs ?? latestMs;
    if (startMs == null) {
      return null;
    }

    const successorEvent = findNextReleasedEvent(cycle, product);
    const successorProduct = successorEvent?.primaryProduct ?? cycle.latestEvent?.primaryProduct ?? null;
    const newerMs = successorEvent?.dateMs ?? latestMs;
    const endMs = Math.max(nowMs, newerMs ?? nowMs, startMs);
    const nodes = [
      {
        id: "this-model",
        role: "start",
        style: "solid",
        caption: "Released",
        dateLabel: formatCatalogMonthShort(startMs),
        ms: startMs,
      },
    ];

    if (newerMs != null && newerMs !== startMs) {
      nodes.push({
        id: "newer-model",
        role: "mid",
        style: "solid",
        caption: "Replaced",
        dateLabel: formatCatalogMonthShort(newerMs),
        detail: successorProduct?.fields?.productName ?? cycle.latestProduct?.name ?? "",
        ms: newerMs,
      });
    }

    nodes.push({
      id: "today",
      role: "end",
      style: "today",
      caption: "Today",
      dateLabel: "Today",
      ms: nowMs,
    });

    return {
      startMs,
      endMs,
      todayPercent: timelinePercent(startMs, endMs, nowMs),
      fillPercent: timelinePercent(startMs, endMs, nowMs),
      nodes: placeTimelineNodes(startMs, endMs, nodes),
    };
  }

  if (kind === "upcoming") {
    const startMs = latestMs;
    const targetMs = productMs ?? successorMs;
    if (startMs == null && targetMs == null) {
      return null;
    }

    const rangeStart = startMs ?? nowMs;
    const endMs = Math.max(targetMs ?? nowMs, nowMs, rangeStart);
    const nodes = [];

    if (startMs != null) {
      nodes.push({
        id: "current-model",
        role: "start",
        style: "solid",
        caption: "Current model",
        dateLabel: formatCatalogMonthShort(startMs),
        detail: cycle.latestProduct?.name ?? "",
        ms: startMs,
      });
    }

    nodes.push({
      id: "today",
      role: "mid",
      style: "today",
      caption: "Today",
      dateLabel: "Today",
      ms: nowMs,
    });

    if (targetMs != null) {
      nodes.push({
        id: "target",
        role: "end",
        style: "hollow",
        caption: product?.fields?.status === "announced" ? "Announced" : "Rumored",
        dateLabel: formatCatalogMonthShort(targetMs),
        detail: product?.fields?.productName ?? "",
        ms: targetMs,
      });
    }

    return {
      startMs: rangeStart,
      endMs,
      todayPercent: timelinePercent(rangeStart, endMs, nowMs),
      fillPercent: timelinePercent(rangeStart, endMs, nowMs),
      nodes: placeTimelineNodes(rangeStart, endMs, nodes),
    };
  }

  const startMs = latestMs ?? productMs;
  if (startMs == null) {
    return null;
  }

  let nextMs = successorMs;
  let nextCaption = successor?.status === "announced" ? "Announced" : successor ? "Rumored" : "";
  let nextDetail = successor ? joinNames(successor.products) : "";
  let nextDateLabel = nextMs == null ? "" : formatCatalogMonthShort(nextMs);

  if (nextMs == null && cycle.typicalCycleDays && cycle.verdict !== "discontinued") {
    const estimatedMs = addUtcDays(startMs, cycle.typicalCycleDays);
    if (estimatedMs >= nowMs) {
      nextMs = estimatedMs;
      nextCaption = "Estimated";
      nextDateLabel = formatCatalogMonthShort(nextMs);
      nextDetail = "";
    }
  }

  const endMs = Math.max(nextMs ?? nowMs, nowMs, startMs);
  const nodes = [
    {
      id: "release",
      role: "start",
      style: "solid",
      caption: "Released",
      dateLabel: formatCatalogMonthShort(startMs),
      ms: startMs,
    },
    {
      id: "today",
      role: nextMs != null && nextMs < nowMs ? "end" : "mid",
      style: "today",
      caption: "Today",
      dateLabel: "Today",
      ms: nowMs,
    },
  ];

  if (nextMs != null) {
    nodes.push({
      id: "next",
      role: nextMs < nowMs ? "mid" : "end",
      style: "hollow",
      caption: nextCaption,
      dateLabel: nextDateLabel,
      detail: nextDetail,
      ms: nextMs,
    });
  }

  return {
    startMs,
    endMs,
    todayPercent: timelinePercent(startMs, endMs, nowMs),
    fillPercent: timelinePercent(startMs, endMs, nowMs),
    nodes: placeTimelineNodes(startMs, endMs, nodes),
  };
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

function isUndatedRumorForOldModel({ daysSinceRelease, typicalCycleDays, upcomingSuccessor }) {
  return (
    upcomingSuccessor?.status === "rumored" &&
    upcomingSuccessor.daysUntilRelease == null &&
    typicalCycleDays == null &&
    daysSinceRelease > UNDATED_RUMOR_MIN_AGE_DAYS
  );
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

  if (isUndatedRumorForOldModel({ daysSinceRelease, typicalCycleDays, upcomingSuccessor })) {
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

export function getProductThumbnailUrl(product) {
  const url = product?.fields?.images?.[0]?.fields?.file?.url;
  if (!url) {
    return null;
  }

  return url.startsWith("//") ? `https:${url}` : url;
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
    startingPrice: getStartingPrice(product),
    priceLabel: formatProductStartingPrice(product),
    availability: getAvailability(product),
    imageUrl: getProductThumbnailUrl(product),
  };
}

function buildSuccessor(event, nowMs) {
  if (!event) {
    return null;
  }

  const primary = event.primaryProduct;
  const dateValue = getProductDateValue(primary);
  const daysUntilRelease = event.dateMs == null ? null : daysBetween(nowMs, event.dateMs);
  const status = primary?.fields?.status;
  const friendlyDateLabel = status === "rumored" ? formatCatalogMonthYear(dateValue) : formatCatalogDate(dateValue);

  return {
    ...summarizeProduct(primary),
    products: event.products.map(summarizeProduct),
    estimatedDate: dateValue,
    estimatedDateLabel: formatCatalogDate(dateValue),
    friendlyDateLabel,
    daysUntilRelease,
    windowLabel: friendlyDateLabel || "Date to be announced",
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
  const lineProducts = (products ?? []).filter((product) => getEffectiveProductLine(product) === productLine);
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
  // A line with nothing on sale and nothing expected gets no buying advice.
  const isDiscontinuedLine =
    Boolean(latestEvent) && !upcomingSuccessor && latestEvent.products.every(isDiscontinuedProduct);
  const verdict = isDiscontinuedLine
    ? "discontinued"
    : latestEvent
    ? getBuyWaitVerdict({ daysSinceRelease, typicalCycleDays, upcomingSuccessor })
    : upcomingSuccessor
      ? "upcoming"
      : null;

  const cycle = {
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
    verdictLabel:
      !latestEvent && upcomingSuccessor
        ? (VERDICT_LABELS[upcomingSuccessor.status] ?? VERDICT_LABELS.upcoming)
        : (VERDICT_LABELS[verdict] ?? ""),
    replacement: isDiscontinuedLine ? findReplacement(productLine, products) : null,
    timingLabel: formatTimingLine(daysSinceRelease, typicalCycleDays),
    successorLabel: formatSuccessorLabel(upcomingSuccessor),
    progress: cycleProgress(daysSinceRelease, typicalCycleDays),
  };

  cycle.footerLabel = formatBuyGuideFooter(cycle, now);
  cycle.timeline = buildReleaseTimeline({
    kind: "current",
    product: latestEvent?.primaryProduct,
    cycle,
    now,
  });

  return cycle;
}

export function formatAgeShort(days) {
  if (days == null) {
    return "";
  }
  if (days <= 0) {
    return "Out today";
  }
  if (days === 1) {
    return "1 day old";
  }

  const age = formatFriendlyAge(days).replace(/ ago$/, " old");
  return age;
}

function compactFooterName(name, productLine) {
  const compact = String(name ?? "")
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+\d+(\.\d+)?-inch/gi, "")
    .replace(/\s+/g, " ")
    .trim();

  if (compact.length > 22) {
    return productLine || compact;
  }

  return compact || productLine || name;
}

// Whole calendar months and years, so list rows never disagree with the Buyer's Guide card.
function formatFooterAge(cycle, now) {
  const parts = getCalendarAgeParts(parseCatalogDate(cycle?.latestReleaseDate), startOfUtcDay(now));
  if (!parts || parts.future || parts.totalMonths < 2) {
    return formatAgeShort(cycle?.daysSinceRelease);
  }
  return parts.totalMonths < 24 ? `${parts.totalMonths} months old` : `${parts.years} years old`;
}

export function formatBuyGuideFooter(cycle, now = new Date()) {
  const age = formatFooterAge(cycle, now);
  const successor = cycle?.upcomingSuccessor;

  if (!cycle?.latestProduct && cycle?.daysSinceRelease == null && successor) {
    const statusWord = successor.status === "announced" ? "Announced" : "Rumored";
    const dateLabel = successor.estimatedDate ? formatCatalogMonthShort(successor.estimatedDate) : "";
    return [statusWord, dateLabel].filter(Boolean).join(" · ");
  }

  if (cycle?.verdict === "discontinued") {
    const replacedBy = cycle.replacement ? `replaced by ${cycle.replacement.name}` : "";
    return [age, replacedBy].filter(Boolean).join(" · ");
  }

  if (successor) {
    const statusWord = successor.status === "announced" ? "announced" : "rumored";
    const dateLabel = successor.estimatedDate ? formatCatalogMonthShort(successor.estimatedDate) : "";
    const name = compactFooterName(successor.name || joinNames(successor.products), cycle.productLine);
    return [age, `${name} ${statusWord}${dateLabel ? ` ${dateLabel}` : ""}`].filter(Boolean).join(" · ");
  }

  if (cycle?.typicalCycleDays && cycle.latestReleaseDate) {
    const estimatedMs = parseCatalogDate(cycle.latestReleaseDate) + cycle.typicalCycleDays * MS_PER_DAY;
    if (estimatedMs < startOfUtcDay(now)) {
      return [age, "usual update window has passed"].filter(Boolean).join(" · ");
    }
    return [age, `next update around ${formatCatalogMonthShort(estimatedMs)}`].filter(Boolean).join(" · ");
  }

  if (cycle?.typicalCycleDays == null && (cycle?.daysSinceRelease ?? 0) < 730) {
    return [age, "first generation"].filter(Boolean).join(" · ");
  }

  return age;
}

function formatSuccessorLabel(successor) {
  if (!successor) {
    return "";
  }

  const names = joinNames(successor.products);
  const statusWord = successor.status === "announced" ? "announced" : "rumored";
  const timing = successor.friendlyDateLabel ? ` for ${successor.friendlyDateLabel}` : "";
  return `Next up: ${names}, ${statusWord}${timing}`;
}

export function buildReleaseCycleIndex(products, now = new Date()) {
  const lines = [...new Set((products ?? []).map((product) => getEffectiveProductLine(product)).filter(Boolean))];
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

export function findNextReleasedEvent(cycle, product) {
  const events = cycle?.releasedEvents ?? [];
  const currentEvent = findEventForProduct(events, product);
  if (!currentEvent) {
    return null;
  }

  const currentIndex = events.indexOf(currentEvent);
  if (currentIndex >= 0) {
    return events[currentIndex + 1] ?? null;
  }

  return (
    events.find((event) => event.dateMs != null && currentEvent.dateMs != null && event.dateMs > currentEvent.dateMs) ??
    null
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

let cachedCycleProducts = null;
let cachedCycleNowDay = null;
let cachedCycleIndex = null;

function getReleaseCycleIndex(products, now) {
  if (products instanceof Map) {
    return products;
  }

  const nowDay = startOfUtcDay(now);
  if (products === cachedCycleProducts && nowDay === cachedCycleNowDay && cachedCycleIndex) {
    return cachedCycleIndex;
  }

  cachedCycleProducts = products;
  cachedCycleNowDay = nowDay;
  cachedCycleIndex = buildReleaseCycleIndex(products, now);
  return cachedCycleIndex;
}

export function getProductReleaseCycle(product, products, now = new Date()) {
  const productLine = getEffectiveProductLine(product);
  if (!productLine) {
    return null;
  }

  const index = getReleaseCycleIndex(products, now);
  const cycle = index.get(productLine);
  if (!cycle) {
    return null;
  }

  const status = product.fields.status;
  const latestProduct = cycle.latestProduct;
  const isLatestGeneration = Boolean(findEventForProduct([cycle.latestEvent].filter(Boolean), product));
  const isUpcoming = status === "announced" || status === "rumored";
  const isSuperseded = status === "released" && cycle.latestEvent && !isLatestGeneration;
  const nowMs = startOfUtcDay(now);
  const productDateMs = parseCatalogDate(getProductDateValue(product));
  const productDaysSinceRelease =
    status === "released" && productDateMs != null ? daysBetween(productDateMs, nowMs) : cycle.daysSinceRelease;
  const releaseAgeLabel = status === "released" ? formatProductReleaseAge(product, now) : "";

  let kind = "current";
  let verdict = cycle.verdict;
  if (isUpcoming) {
    kind = "upcoming";
    verdict = "upcoming";
  } else if (isSuperseded) {
    kind = "superseded";
    verdict = "superseded";
  } else if (isDiscontinuedProduct(product) && !cycle.upcomingSuccessor) {
    verdict = "discontinued";
  }

  const productCycle = {
    ...cycle,
    kind,
    verdict,
    verdictLabel:
      kind === "superseded"
        ? VERDICT_LABELS.superseded
        : kind === "upcoming"
          ? (VERDICT_LABELS[status] ?? VERDICT_LABELS.upcoming)
          : (VERDICT_LABELS[verdict] ?? ""),
    isLatestGeneration,
    isSuperseded,
    isUpcoming,
    currentProduct: summarizeProduct(product),
    lineDaysSinceRelease: cycle.daysSinceRelease,
    daysSinceRelease: status === "released" ? productDaysSinceRelease : cycle.daysSinceRelease,
    releaseAgeLabel,
    nextReleasedEvent: isSuperseded ? findNextReleasedEvent(cycle, product) : null,
  };

  productCycle.summary = buildCycleSummary({
    kind,
    cycle: productCycle,
    product,
    latestProduct,
    now,
  });
  productCycle.timeline = buildReleaseTimeline({ kind, product, cycle: productCycle, now });
  return productCycle;
}

function formatCameOutClause(days, fromMs, nowMs) {
  if (fromMs != null && nowMs != null) {
    const duration = formatCalendarDuration(fromMs, nowMs);
    if (!duration) {
      return "recently";
    }
    if (duration === "Today") {
      return "today";
    }
    if (duration === "1 day") {
      return "yesterday";
    }
    return `${duration} ago`;
  }

  const age = formatFriendlyAge(days);
  if (!age) {
    return "recently";
  }
  if (age === "today" || age === "yesterday") {
    return age;
  }
  return age;
}

function buildCycleSummary({ kind, cycle, product, latestProduct, now = new Date() }) {
  const successor = cycle.upcomingSuccessor;
  const successorName = successor ? joinNames(successor.products) : "";
  const nowMs = startOfUtcDay(now);
  const productDateMs = parseCatalogDate(getProductDateValue(product));
  const latestDateMs = parseCatalogDate(cycle.latestReleaseDate);
  const cameOut = formatCameOutClause(
    cycle.daysSinceRelease,
    kind === "superseded" ? productDateMs : latestDateMs,
    nowMs,
  );

  if (kind === "superseded") {
    const latestName = latestProduct?.name ?? "the latest model";
    return {
      text: `A newer version is already out. Check out ${latestName} instead.`,
      linkProduct: latestProduct,
      linkLabel: latestName,
    };
  }

  if (kind === "upcoming") {
    if (!latestProduct) {
      return {
        text: `${product.fields.productName} is the first model we're tracking in this lineup.`,
        linkProduct: null,
        linkLabel: null,
      };
    }

    return {
      text: `Not out yet. The current ${latestProduct.name} came out ${cameOut}.`,
      linkProduct: latestProduct,
      linkLabel: latestProduct.name,
    };
  }

  if (cycle.verdict === "discontinued") {
    const { replacement } = cycle;
    return {
      text: replacement
        ? `Apple no longer sells this model. Look at the ${replacement.name} instead.`
        : "Apple no longer sells this model.",
      linkProduct: replacement,
      linkLabel: replacement?.name ?? null,
    };
  }

  const sentences = [];
  if (cycle.verdict === "buy") {
    sentences.push("This model came out recently, so it's a great time to buy.");
  } else if (cycle.verdict === "mid-cycle") {
    sentences.push(
      cycle.typicalCycleDays == null
        ? "There's not much update history yet, so it's still a solid buy if you need one now."
        : "It's roughly halfway through its usual cycle, so it's still a solid buy if you need one now.",
    );
  } else if (cycle.verdict === "caution") {
    const rumorSoon =
      successor?.status === "rumored" &&
      successor.daysUntilRelease != null &&
      successor.daysUntilRelease <= CAUTION_RUMOR_WINDOW_DAYS &&
      (cycle.typicalCycleDays == null || cycle.daysSinceRelease < cycle.typicalCycleDays * CAUTION_CYCLE_FRACTION);
    const oldWithUndatedRumor = isUndatedRumorForOldModel({ ...cycle, upcomingSuccessor: successor });
    sentences.push(
      oldWithUndatedRumor
        ? "This model is more than a year old and a new version is rumored, with no date yet, so you might want to hold off unless you need one soon."
        : rumorSoon
          ? "A new version is rumored for the next few months, so you might want to hold off unless you need one soon."
          : "It's getting closer to its usual update window, so you might want to hold off unless you need one soon.",
    );
  } else if (cycle.verdict === "wait") {
    const successorSoon =
      successor?.status === "announced" ||
      (successor?.daysUntilRelease != null && successor.daysUntilRelease <= WAIT_RUMOR_WINDOW_DAYS);
    sentences.push(
      successorSoon
        ? "A new version could be right around the corner, so it's probably worth waiting if you can."
        : "It's past its usual update window, so it's probably worth waiting if you can.",
    );
  }

  const reasonText = sentences.join(" ");

  if (successor) {
    const timing = successor.friendlyDateLabel ? ` for ${successor.friendlyDateLabel}` : "";
    const statusWord = successor.status === "announced" ? "announced" : "rumored";
    const verb = (successor.products?.length ?? 1) > 1 ? "are" : "is";
    sentences.push(`${successorName} ${verb} ${statusWord}${timing}.`);
  }

  return {
    text: sentences.join(" "),
    linkProduct: successor,
    linkLabel: successorName || null,
    reasonText,
    upcoming: successor
      ? {
          products: successor.products,
          statusLabel: successor.status === "announced" ? "Announced" : "Rumored",
          dateLabel: successor.friendlyDateLabel || "",
        }
      : null,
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
        .filter((cycle) => cycle?.latestProduct || cycle?.upcomingSuccessor)
        // The guide is for deciding what to buy, so leave out what Apple no longer sells.
        .filter((cycle) => cycle.verdict !== "discontinued")
        .sort(compareSubLines),
    }))
    .filter((group) => group.subLines.length > 0);
}

function cycleMatchesFilters(cycle, filters, catalogProducts) {
  if (!cycle?.latestProduct && !cycle?.upcomingSuccessor) {
    return false;
  }

  if (filters.productLines?.length > 0 && !filters.productLines.includes(cycle.productLine)) {
    return false;
  }

  if (filters.years?.length > 0) {
    const yearMs = parseCatalogDate(cycle.latestReleaseDate || cycle.upcomingSuccessor?.estimatedDate);
    const year = yearMs == null ? "" : String(new Date(yearMs).getUTCFullYear());
    if (!filters.years.includes(year)) {
      return false;
    }
  }

  if (filters.statuses?.length > 0) {
    const statuses = new Set([cycle.latestProduct?.status, cycle.upcomingSuccessor?.status].filter(Boolean));
    if (!filters.statuses.some((status) => statuses.has(status))) {
      return false;
    }
  }

  if ((filters.availabilities ?? []).length > 0) {
    const featured = cycle.latestProduct ?? cycle.upcomingSuccessor;
    if (!filters.availabilities.includes(featured?.availability)) {
      return false;
    }
  }

  if (filters.query?.trim()) {
    const related = (catalogProducts ?? []).filter((product) => getEffectiveProductLine(product) === cycle.productLine);
    const haystack = [
      cycle.productLine,
      cycle.latestProduct?.name,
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
