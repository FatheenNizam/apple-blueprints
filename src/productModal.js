import {
  formatFriendlyAge,
  formatFriendlyCycle,
  formatProductReleaseAge,
  getProductDateValue,
  parseCatalogDate,
} from "./releaseCycle.js";
import { getAvailability, getAvailabilityLabel } from "./productPricing.js";
import { dateFormatter } from "./dateFormat.js";

export function getProductStatusLabel(status = "") {
  if (status === "released") {
    return "Released";
  }
  if (status === "announced") {
    return "Announced";
  }
  if (status === "rumored") {
    return "Rumored";
  }
  return "";
}

export const AVAILABLE_LABEL = "Available";
export const LATEST_MODEL_LABEL = "Latest model";
export const OLDER_GEN_LABEL = "Older gen";
export const AVAILABLE_LATEST_LABEL = "Available · Latest model";
export const AVAILABLE_OLDER_GEN_LABEL = "Available · Older gen";

const EXPLORE_HIDDEN_PILL_LABELS = new Set([AVAILABLE_LABEL, LATEST_MODEL_LABEL, OLDER_GEN_LABEL]);
const BUY_GUIDE_HIDDEN_PILL_LABELS = new Set([AVAILABLE_LABEL, LATEST_MODEL_LABEL]);

export function getExploreCardPills(badge) {
  if (badge?.field !== "availability") {
    return [];
  }

  return (badge.pills ?? []).filter((pill) => !EXPLORE_HIDDEN_PILL_LABELS.has(pill.label));
}

export function getBuyGuideCardPills(badge) {
  if (badge?.field !== "availability") {
    return [];
  }

  return (badge.pills ?? []).filter((pill) => !BUY_GUIDE_HIDDEN_PILL_LABELS.has(pill.label));
}

function availablePill() {
  return { label: AVAILABLE_LABEL, tone: "current", dot: true, field: "availability", prefix: "Availability: " };
}

function generationPill(label, tone) {
  return { label, tone, dot: false, field: "generation", prefix: "Generation: " };
}

export function getProductModalStatusPill(status, availability, lineage = {}) {
  if (status === "released" && availability === "discontinued") {
    const pill = {
      label: getAvailabilityLabel("discontinued"),
      tone: "discontinued",
      dot: false,
      field: "availability",
      prefix: "Availability: ",
    };
    return { ...pill, pills: [pill] };
  }

  if (
    status === "released" &&
    availability === "current" &&
    (lineage?.isSuperseded || lineage?.isLatestGeneration === false)
  ) {
    return {
      label: AVAILABLE_OLDER_GEN_LABEL,
      tone: "older-gen",
      dot: true,
      field: "availability",
      pills: [availablePill(), generationPill(OLDER_GEN_LABEL, "older-gen")],
    };
  }

  if (status === "released" && availability === "current" && lineage?.isLatestGeneration !== false) {
    if (lineage?.isLatestGeneration === true || lineage?.isLatestGeneration == null) {
      return {
        label: AVAILABLE_LATEST_LABEL,
        tone: "current",
        dot: true,
        field: "availability",
        pills: [availablePill(), generationPill(LATEST_MODEL_LABEL, "latest")],
      };
    }
  }

  const label = getProductStatusLabel(status);
  if (!label) {
    return null;
  }

  return { label, tone: status, dot: true, field: "status", pills: null };
}

export function getProductStatusBadge(product, cycle) {
  const status = product?.fields?.status;
  const availability = getAvailability(product);
  return getProductModalStatusPill(status, availability, {
    isLatestGeneration: cycle?.isLatestGeneration,
    isSuperseded: cycle?.isSuperseded,
  });
}

export function getProductAvailabilityDisplayLabel(product, cycle) {
  if (product?.fields?.status === "rumored") {
    return "";
  }

  const badge = getProductStatusBadge(product, cycle);
  if (badge?.field === "availability") {
    return badge.label;
  }

  return getAvailabilityLabel(getAvailability(product));
}

const HERO_DATE_LABEL_PREFIX = /^(released|releases|announced|expected|rumored)\b/i;

export function getProductHeroDateField(product) {
  const status = product?.fields?.status;
  if (status === "rumored" && getRumoredWindowLabel(product)) {
    return "window";
  }

  const fields = product?.fields ?? {};
  if (fields.releasedDate) {
    return "releasedDate";
  }
  if (fields.announcedDate) {
    return "announcedDate";
  }
  if (fields.rumoredDate) {
    return "rumoredDate";
  }
  return "";
}

export function getProductHeroDatePrefix(product) {
  const status = product?.fields?.status ?? "";
  const field = getProductHeroDateField(product);
  if (!field) {
    return "";
  }

  if (status === "rumored" || field === "window" || field === "rumoredDate") {
    return "Expected";
  }
  if (field === "announcedDate") {
    return "Announced";
  }
  if (field === "releasedDate") {
    return status === "announced" ? "Releases" : "Released";
  }
  if (status === "announced") {
    return "Announced";
  }
  if (status === "released") {
    return "Released";
  }
  return "";
}

export function formatProductHeroDate(product) {
  const status = product?.fields?.status;
  if (status === "rumored") {
    const windowLabel = getRumoredWindowLabel(product);
    if (windowLabel) {
      return windowLabel;
    }
  }

  const value = getProductDateValue(product);
  if (!value) {
    return "";
  }

  const day = String(value).split("T")[0];
  const [year, month, date] = day.split("-").map(Number);
  if (!year || !month) {
    return "";
  }

  if (!date) {
    return dateFormatter({
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(Date.UTC(year, month - 1, 1)));
  }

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

export function formatProductHeroDateLabel(product) {
  const date = formatProductHeroDate(product);
  if (!date) {
    return "";
  }
  if (HERO_DATE_LABEL_PREFIX.test(date)) {
    return date;
  }

  const prefix = getProductHeroDatePrefix(product);
  return prefix ? `${prefix} ${date}` : date;
}

export function getRumoredWindowLabel(product) {
  const features = product?.fields?.features ?? [];
  const match = features.find(
    (feature) => /\b(launch window|expected)\b/i.test(feature) && /\b20\d{2}\b/.test(feature),
  );
  if (!match) {
    return "";
  }

  const label = String(match)
    .replace(/^Expected\s+/i, "")
    .replace(/\s+launch window$/i, "")
    .trim();

  return label ? label.charAt(0).toUpperCase() + label.slice(1) : "";
}

export function getProductShareUrl(slug, origin = "") {
  if (!slug) {
    return "";
  }

  const base = String(origin || "").replace(/\/$/, "");
  return `${base}/product/${slug}`;
}

export function parseSourceEntry(source) {
  const rawTitle = String(source?.fields?.title ?? "").trim();
  const url = String(source?.fields?.url ?? "").trim();
  const separator = rawTitle.indexOf(" - ");
  if (separator > 0) {
    return {
      publisher: rawTitle.slice(0, separator).trim(),
      title: rawTitle.slice(separator + 3).trim(),
      url,
    };
  }

  let hostname = "";
  try {
    hostname = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    hostname = "";
  }

  return {
    publisher: hostname || "Source",
    title: rawTitle || url,
    url,
  };
}

export function formatSourcesCountLabel(sources = [], status = "") {
  const count = sources.length;
  const official = status === "released" || status === "announced";
  if (official) {
    return count === 1 ? "1 official report" : `${count} official reports`;
  }
  return count === 1 ? "1 report" : `${count} reports`;
}

export function getProductImageSources(product) {
  return (product?.fields?.images ?? [])
    .map((image) => String(image?.fields?.description ?? "").trim())
    .filter(Boolean)
    .map((url) => {
      let hostname = "";
      try {
        hostname = new URL(url).hostname.replace(/^www\./, "");
      } catch {
        hostname = "";
      }

      return {
        publisher: "Image source",
        title: hostname || "View image source",
        url,
      };
    });
}

export function getModalSourceEntries(product) {
  const articles = (product?.fields?.sources ?? []).map(parseSourceEntry).filter((entry) => entry.url);
  return [...articles, ...getProductImageSources(product)];
}

export function formatElapsedDuration(days) {
  if (days == null) {
    return "";
  }
  if (days <= 0) {
    return "Today";
  }

  return formatFriendlyAge(days).replace(/ ago$/, "");
}

export function formatProductElapsedDuration(product, cycle, now = new Date()) {
  if (cycle?.releaseAgeLabel) {
    return cycle.releaseAgeLabel;
  }

  const calendarAge = formatProductReleaseAge(product, now);
  if (calendarAge) {
    return calendarAge;
  }

  return formatElapsedDuration(cycle?.daysSinceRelease);
}

export function shouldShowReleaseCycleCard(product) {
  return product?.fields?.status !== "rumored";
}

export function getBuyerGuideHeading(cycle, product) {
  const status = product?.fields?.status;
  if (status === "rumored") {
    return "Not released yet";
  }
  if (status === "announced") {
    return "Announced";
  }
  if (cycle?.kind === "superseded") {
    return "Newer model out";
  }
  if (cycle?.verdict === "discontinued") {
    return "Discontinued";
  }
  if (cycle?.verdict === "buy") {
    return "Good time to buy";
  }
  if (cycle?.verdict === "mid-cycle") {
    return "Neutral";
  }
  if (cycle?.verdict === "caution") {
    return "Maybe wait";
  }
  if (cycle?.verdict === "wait") {
    return "Worth waiting";
  }
  return cycle?.verdictLabel || "";
}

export function buildBuyerGuideSummary(cycle, product) {
  const status = product?.fields?.status;
  if (status === "rumored" || status === "announced") {
    const current = cycle?.latestProduct;
    if (!current?.name) {
      return {
        text: `${product.fields.productName} is the first model we are tracking in this lineup. It has not been confirmed.`,
        linkProduct: null,
        linkLabel: null,
      };
    }

    const age = formatElapsedDuration(cycle.daysSinceRelease);
    const ageText = age ? `${age} old` : "already out";
    return {
      text: `The current ${current.name} is ${ageText}. The next model has not been confirmed.`,
      linkProduct: current,
      linkLabel: current.name,
    };
  }

  const age = cycle?.releaseAgeLabel
    ? cycle.releaseAgeLabel === "Today"
      ? "today"
      : cycle.releaseAgeLabel === "1 day"
        ? "yesterday"
        : `${cycle.releaseAgeLabel} ago`
    : formatFriendlyAge(cycle?.daysSinceRelease);
  const cycleLabel = formatFriendlyCycle(cycle?.typicalCycleDays);
  const sentences = [];
  if (age) {
    const showCycle = cycleLabel && cycle?.verdict !== "discontinued" && cycle?.kind !== "superseded";
    sentences.push(showCycle ? `Came out ${age}, and this line ${cycleLabel}.` : `Came out ${age}.`);
  }
  // The next model gets its own row, so the paragraph only explains the verdict.
  const upcoming = cycle?.summary?.upcoming ?? null;
  const reason = upcoming ? cycle.summary.reasonText : cycle?.summary?.text;
  // "Good time to buy" and "Newer model out" are already the heading; don't say them twice.
  const repeatsHeading = cycle?.verdict === "buy" && age;
  if (reason && !repeatsHeading) {
    sentences.push(reason.replace(/^A newer version is already out\. /, ""));
  }

  if (upcoming) {
    return { text: sentences.join(" "), linkProduct: null, linkLabel: null, upcoming };
  }

  return {
    text: sentences.join(" "),
    linkProduct: cycle?.summary?.linkProduct ?? null,
    linkLabel: cycle?.summary?.linkLabel ?? null,
  };
}
