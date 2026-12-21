export const COMPARE_CATEGORIES = [
  {
    id: "chip",
    label: "Chip & Performance",
    icon: "memory",
    keywords: [
      "chip",
      "cpu",
      "gpu",
      "neural",
      "ram",
      "memory",
      "cooling",
      "vapor",
      "apple intelligence",
      "processor",
      "silicon",
      "m1",
      "m2",
      "m3",
      "m4",
      "m5",
      "m6",
      "a14",
      "a15",
      "a16",
      "a17",
      "a18",
      "a19",
      "a20",
      "performance",
    ],
  },
  {
    id: "camera",
    label: "Camera",
    icon: "photo_camera",
    keywords: [
      "camera",
      "mp",
      "fusion",
      "telephoto",
      "ultrawide",
      "ultra wide",
      "zoom",
      "center stage",
      "video",
      "lidar",
      "liDAR",
      "aperture",
      "dual capture",
      "photo",
      "front camera",
    ],
  },
  {
    id: "display",
    label: "Display",
    icon: "smartphone",
    keywords: [
      "display",
      "oled",
      "proled",
      "xdr",
      "promotion",
      "brightness",
      "nits",
      "bezel",
      "dynamic island",
      "screen",
      "refresh",
      "anti-reflective",
      "always-on",
      "always on",
    ],
  },
  {
    id: "design",
    label: "Design & Build",
    icon: "devices",
    keywords: [
      "titanium",
      "aluminum",
      "aluminium",
      "thin",
      "light",
      "finish",
      "color",
      "colour",
      "action button",
      "camera control",
      "waterproof",
      "body",
      "design",
      "glass",
      "build",
    ],
  },
  {
    id: "battery",
    label: "Battery & Charging",
    icon: "battery_charging_full",
    keywords: ["battery", "magsafe", "qi2", "usb-c", "usb c", "thunderbolt", "charging", "charge", "power"],
  },
  {
    id: "connectivity",
    label: "Connectivity & Software",
    icon: "wifi",
    keywords: [
      "wi-fi",
      "wifi",
      "5g",
      "c1",
      "modem",
      "bluetooth",
      "ultra wideband",
      "ios",
      "macos",
      "watchos",
      "ipados",
      "siri",
      "satellite",
      "spatial audio",
      "anc",
      "noise",
      "software",
    ],
  },
];

const CATEGORY_PRIORITY = ["chip", "display", "camera", "battery", "design", "connectivity", "other"];
const BUYER_CATEGORY_ORDER = ["chip", "display", "camera", "battery", "design", "connectivity"];
const SHORT_CATEGORY_LABELS = {
  chip: "Chip",
  display: "Display",
  camera: "Camera",
  battery: "Battery",
  design: "Design",
  connectivity: "Connectivity",
};

export function normalizeFeatureText(value = "") {
  return String(value).trim().replace(/\s+/g, " ").toLowerCase();
}

function keywordMatches(haystack, keyword) {
  const needle = keyword.toLowerCase();
  if (needle.length <= 3) {
    return new RegExp(`(?:^|[^a-z0-9])${needle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z0-9])`).test(haystack);
  }

  return haystack.includes(needle);
}

export function categorizeFeature(feature = "") {
  const haystack = normalizeFeatureText(feature);
  if (!haystack) {
    return "other";
  }

  const match = COMPARE_CATEGORIES.find((category) =>
    category.keywords.some((keyword) => keywordMatches(haystack, keyword)),
  );
  return match?.id ?? "other";
}

function uniqueFeatures(features = []) {
  const seen = new Set();
  const result = [];

  features.forEach((feature) => {
    const key = normalizeFeatureText(feature);
    if (!key || seen.has(key)) {
      return;
    }
    seen.add(key);
    result.push(String(feature).trim());
  });

  return result;
}

function featureSet(features = []) {
  return new Set(uniqueFeatures(features).map(normalizeFeatureText));
}

export function getProductFeatures(product) {
  return uniqueFeatures(product?.fields?.features ?? []);
}

export function buildCompareDiff(leftProduct, rightProduct, { newerSide = "left" } = {}) {
  const leftFeatures = getProductFeatures(leftProduct);
  const rightFeatures = getProductFeatures(rightProduct);
  const leftSet = featureSet(leftFeatures);
  const rightSet = featureSet(rightFeatures);
  const newerFeatures = newerSide === "right" ? rightFeatures : leftFeatures;
  const newerSet = newerSide === "right" ? rightSet : leftSet;
  const olderSet = newerSide === "right" ? leftSet : rightSet;

  const categories = [
    ...COMPARE_CATEGORIES,
    { id: "other", label: "Other highlights", icon: "auto_awesome", keywords: [] },
  ]
    .map((category) => {
      const leftItems = leftFeatures.filter((feature) => categorizeFeature(feature) === category.id);
      const rightItems = rightFeatures.filter((feature) => categorizeFeature(feature) === category.id);
      const shared = leftItems.filter((feature) => rightSet.has(normalizeFeatureText(feature)));
      const leftOnly = leftItems.filter((feature) => !rightSet.has(normalizeFeatureText(feature)));
      const rightOnly = rightItems.filter((feature) => !leftSet.has(normalizeFeatureText(feature)));

      return {
        ...category,
        leftItems,
        rightItems,
        shared,
        leftOnly,
        rightOnly,
        newerOnly: newerSide === "right" ? rightOnly : leftOnly,
        olderOnly: newerSide === "right" ? leftOnly : rightOnly,
      };
    })
    .filter((category) => category.leftItems.length > 0 || category.rightItems.length > 0);

  const upgrades = newerFeatures
    .filter((feature) => !olderSet.has(normalizeFeatureText(feature)))
    .sort((left, right) => {
      const leftRank = CATEGORY_PRIORITY.indexOf(categorizeFeature(left));
      const rightRank = CATEGORY_PRIORITY.indexOf(categorizeFeature(right));
      return leftRank - rightRank;
    })
    .slice(0, 4);

  return {
    categories,
    upgrades,
    newerSide,
  };
}

const HIGHLIGHT_HINTS = {
  chip: [/\bchip\b/i, /\ba\d{2}\b/i, /\bm\d\b/i, /\bsilicon\b/i, /\bcpu\b/i],
  display: [/\bdisplay\b/i, /\bisland\b/i, /\boled\b/i, /\bbrightness\b/i, /\bnits\b/i, /\bbezel/i],
  camera: [/\bcamera\b/i, /\b\d+\s*mp\b/i, /\btelephoto\b/i, /\bfusion\b/i, /\bzoom\b/i],
  battery: [/\bbattery\b/i, /\bcharg/i, /\busb-c\b/i, /\bmagsafe\b/i],
  design: [/\bbody\b/i, /\btitanium\b/i, /\balumin(?:um|ium)\b/i, /\bdesign\b/i, /\bfinish\b/i],
  connectivity: [/\bwi-?fi\b/i, /\b5g\b/i, /\busb-c\b/i, /\bthunderbolt\b/i, /\bmodem\b/i, /\bport/i],
};

const BASELINE_FEATURE_PATTERNS = [
  /\bfanless\b/i,
  /\bultra-thin\b/i,
  /\blaptop design\b/i,
  /\balumin(?:um|ium) enclosure\b/i,
  /\bliquid retina(?: xdr)? display\b/i,
  /\b(?:face|touch) id\b/i,
  /^(?:mac|i|watch|tv|vision)os(?:\s+\d+)?$/i,
  /\bexpected\b.+\b(?:launch|window)\b/i,
  /\blaunch window\b/i,
];

export function isBaselineFeature(feature = "") {
  const text = String(feature).trim();
  if (!text) {
    return true;
  }
  return BASELINE_FEATURE_PATTERNS.some((pattern) => pattern.test(text));
}

function isVaguePerformanceClaim(feature = "") {
  return /\bfaster\b.+\bperformance\b/i.test(feature) && !/\bchip\b/i.test(feature);
}

function meaningfulFeatures(features = []) {
  return features.filter((feature) => !isBaselineFeature(feature) && !isVaguePerformanceClaim(feature));
}

export function shortenChipPhrase(feature = "") {
  return shortenBuyerPhrase(feature)
    .replace(/\s+chip$/i, "")
    .replace(/\s+silicon$/i, "")
    .trim();
}

export function shortenBuyerPhrase(feature = "") {
  const shortened = String(feature)
    .replace(/\s+with variable aperture/gi, "")
    .replace(/\s+for highest sustained performance/gi, "")
    .replace(/\s+in the Camera app/gi, "")
    .replace(/\s+and Siri AI/gi, "")
    .replace(/\s+support$/gi, "")
    .replace(/\s+system$/gi, "")
    .replace(/^Next-generation\s+/i, "")
    .trim();

  if (shortened.length <= 48) {
    return shortened;
  }

  return `${shortened.slice(0, 47).replace(/\s+\S*$/, "")}...`;
}

function pickHighlight(features = [], categoryId) {
  if (features.length === 0) {
    return "";
  }

  const hints = HIGHLIGHT_HINTS[categoryId] ?? [];
  return [...features].sort((left, right) => scoreHighlight(right, hints) - scoreHighlight(left, hints))[0];
}

function scoreHighlight(feature, hints) {
  let score = 0;
  hints.forEach((hint, index) => {
    if (hint.test(feature)) {
      score += 10 - index;
    }
  });
  if (feature.length <= 36) {
    score += 2;
  }
  if (feature.length > 56) {
    score -= 3;
  }
  return score;
}

const STOP_TOKENS = new Set(["with", "from", "that", "this", "than", "into", "over", "more", "less", "next", "generation"]);

function significantTokens(feature = "") {
  return new Set(
    normalizeFeatureText(feature)
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 3 && !STOP_TOKENS.has(token)),
  );
}

const GENERIC_PAIR_TOKENS = new Set(["chip", "camera", "display", "battery", "design", "body", "life"]);

function canPairUpgrade(olderFeature, newerFeature, categoryId) {
  const olderTokens = significantTokens(olderFeature);
  for (const token of significantTokens(newerFeature)) {
    if (!GENERIC_PAIR_TOKENS.has(token) && olderTokens.has(token)) {
      return true;
    }
  }

  if (categoryId === "chip") {
    const chipHint = /\b(chip|a\d{2}|m\d|silicon)\b/i;
    return chipHint.test(olderFeature) && chipHint.test(newerFeature);
  }

  if (categoryId === "battery") {
    return /\bbattery\b/i.test(olderFeature) && /\bbattery\b/i.test(newerFeature);
  }

  return false;
}

function isCurrentNewer(currentProduct, comparedProduct) {
  const currentDate = currentProduct?.fields?.releasedDate || currentProduct?.fields?.announcedDate || "";
  const comparedDate = comparedProduct?.fields?.releasedDate || comparedProduct?.fields?.announcedDate || "";
  if (!currentDate && !comparedDate) {
    return true;
  }
  return comparedDate <= currentDate;
}

export function buildBuyerTakeaways(currentProduct, comparedProduct, { limit = 4 } = {}) {
  const currentIsNewer = isCurrentNewer(currentProduct, comparedProduct);
  const diff = buildCompareDiff(currentProduct, comparedProduct, { newerSide: currentIsNewer ? "left" : "right" });
  const rows = [];

  for (const id of BUYER_CATEGORY_ORDER) {
    const category = diff.categories.find((item) => item.id === id);
    if (!category) {
      continue;
    }

    const currentOnly = meaningfulFeatures(category.leftOnly);
    const comparedOnly = meaningfulFeatures(category.rightOnly);
    if (currentOnly.length === 0 && comparedOnly.length === 0) {
      continue;
    }

    let kind = "new";
    let takeaway = "";

    const currentHighlight = pickHighlight(currentOnly, id);
    const comparedHighlight = pickHighlight(comparedOnly, id);
    const shorten = id === "chip" ? shortenChipPhrase : shortenBuyerPhrase;

    if (currentIsNewer) {
      if (currentHighlight && comparedHighlight && canPairUpgrade(comparedHighlight, currentHighlight, id)) {
        kind = "upgrade";
        takeaway = `${shorten(comparedHighlight)} → ${shorten(currentHighlight)}`;
      } else if (currentHighlight) {
        kind = "new";
        takeaway = shorten(currentHighlight);
      } else {
        continue;
      }
    } else if (currentHighlight && comparedHighlight && canPairUpgrade(currentHighlight, comparedHighlight, id)) {
      kind = "upgrade";
      takeaway = `${shorten(currentHighlight)} → ${shorten(comparedHighlight)}`;
    } else if (comparedHighlight) {
      kind = "missing";
      takeaway = shorten(comparedHighlight);
    } else {
      continue;
    }

    if (!takeaway) {
      continue;
    }

    rows.push({
      id,
      label: SHORT_CATEGORY_LABELS[id],
      takeaway,
      kind,
    });

    if (rows.length >= limit) {
      break;
    }
  }

  return rows;
}
