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

const CATEGORY_PRIORITY = ["chip", "camera", "display", "battery", "design", "connectivity", "other"];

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
