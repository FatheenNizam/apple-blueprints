import { formatCatalogDate, getProductDateValue } from "./releaseCycle.js";
import { getProductFeatures, normalizeFeatureText } from "./compareDiff.js";
import { getNewerCompareSide } from "./compareState.js";

const EMPTY_VALUE = "—";

const SPEC_MATCHERS = [
  { id: "chip", label: "Chip", test: (text) => /\b([am]\d{1,2}(?:\s*pro|\s*max)?|h\d)\b/i.test(text) || /\bchip\b/i.test(text) },
  { id: "cooling", label: "Cooling", test: (text) => /\b(vapor|cooling)\b/i.test(text) },
  { id: "refresh-rate", label: "Refresh rate", test: (text) => /\b\d+(?:\.\d+)?\s*hz\b/i.test(text) },
  { id: "display-size", label: "Display", test: (text) => /\b\d+(?:\.\d+)?-inch\b/i.test(text) && /\b(display|screen|retina|oled|xdr)\b/i.test(text) },
  { id: "display-bezels", label: "Bezels", test: (text) => /\bbezel/i.test(text) },
  { id: "display-island", label: "Dynamic Island", test: (text) => /\bdynamic island\b/i.test(text) },
  { id: "display", label: "Display", test: (text) => /\b(display|screen|retina|oled|xdr|promotion|nits|brightness)\b/i.test(text) },
  { id: "camera-telephoto", label: "Telephoto camera", test: (text) => /\btelephoto\b/i.test(text) },
  { id: "camera-front", label: "Front camera", test: (text) => /\b(front camera|center stage)\b/i.test(text) },
  { id: "camera-ultrawide", label: "Ultra Wide camera", test: (text) => /\bultra[\s-]?wide\b/i.test(text) },
  { id: "camera-main", label: "Main camera", test: (text) => /\b(main camera|fusion camera|fusion main)\b/i.test(text) || (/\b\d+(?:\.\d+)?\s*mp\b/i.test(text) && /\bcamera\b/i.test(text) && !/\b(telephoto|front|ultra)/i.test(text)) },
  { id: "camera", label: "Camera", test: (text) => /\b(camera|camera control)\b/i.test(text) },
  { id: "battery-hours", label: "Battery", test: (text) => /\b\d+(?:\.\d+)?\s*(?:hr|hrs|hour|hours)\b/i.test(text) },
  { id: "battery", label: "Battery", test: (text) => /\bbattery\b/i.test(text) },
  { id: "charging-port", label: "Charging port", test: (text) => /\b(usb-c|usb c|lightning|thunderbolt)\b/i.test(text) },
  { id: "charging", label: "Charging", test: (text) => /\bcharg/i.test(text) && !/\bcharging case\b/i.test(text) },
  { id: "noise-cancellation", label: "Noise cancellation", test: (text) => /\b(noise cancellation|anc)\b/i.test(text) },
  { id: "transparency", label: "Transparency", test: (text) => /\btransparency\b/i.test(text) },
  { id: "wifi", label: "Wi-Fi", test: (text) => /\bwi-?fi\b/i.test(text) },
  { id: "bluetooth", label: "Bluetooth", test: (text) => /\bbluetooth\b/i.test(text) },
  { id: "storage", label: "Storage", test: (text) => /\b(\d+(?:\.\d+)?\s*(?:gb|tb)|storage|ssd)\b/i.test(text) },
  { id: "memory", label: "Memory", test: (text) => /\b(\d+\s*gb unified memory|unified memory|ram)\b/i.test(text) },
  { id: "health", label: "Health", test: (text) => /\b(heart rate|temperature|ecg|blood oxygen|health)\b/i.test(text) },
  { id: "spatial-audio", label: "Spatial Audio", test: (text) => /\bspatial audio\b/i.test(text) },
  { id: "adaptive-audio", label: "Adaptive Audio", test: (text) => /\badaptive audio\b/i.test(text) },
  { id: "audio", label: "Audio", test: (text) => /\b(audio latency|speaker|find my)\b/i.test(text) },
  { id: "design", label: "Design", test: (text) => /\b(design|finish|colou?r|titanium|alumin(?:um|ium)|ceramic shield|charging case|ear tip)\b/i.test(text) },
];

const QUANTITY_PATTERNS = [
  { unit: "hr", pattern: /(\d+(?:\.\d+)?)\s*(?:hr|hrs|hour|hours)\b/i },
  { unit: "MP", pattern: /(\d+(?:\.\d+)?)\s*mp\b/i },
  { unit: "Hz", pattern: /(\d+(?:\.\d+)?)\s*hz\b/i },
  { unit: "inch", pattern: /(\d+(?:\.\d+)?)-inch\b/i },
  { unit: "nits", pattern: /(\d+(?:\.\d+)?)\s*nits\b/i },
  { unit: "GB", pattern: /(\d+(?:\.\d+)?)\s*gb\b/i },
  { unit: "TB", pattern: /(\d+(?:\.\d+)?)\s*tb\b/i },
  { unit: "x", pattern: /(\d+(?:\.\d+)?)x\b/i },
];

function classifyFeature(feature) {
  const text = String(feature).trim();
  const matcher = SPEC_MATCHERS.find((item) => item.test(text));
  if (matcher) {
    return { id: matcher.id, label: matcher.label, value: text };
  }

  return {
    id: `other:${normalizeFeatureText(text)}`,
    label: "Highlight",
    value: text,
  };
}

function significantTokens(value = "") {
  return new Set(
    normalizeFeatureText(value)
      .split(/[^a-z0-9]+/)
      .filter((token) => token.length > 3),
  );
}

function overlapScore(left, right) {
  const leftTokens = significantTokens(left);
  let score = 0;
  significantTokens(right).forEach((token) => {
    if (leftTokens.has(token)) {
      score += 1;
    }
  });
  return score;
}

function extractSpecs(product) {
  return getProductFeatures(product).map((feature) => classifyFeature(feature));
}

function pairSpecs(currentSpecs, selectedSpecs) {
  const usedSelected = new Set();
  const rows = [];

  currentSpecs.forEach((currentSpec) => {
    const candidates = selectedSpecs
      .map((selectedSpec, index) => ({ selectedSpec, index }))
      .filter(({ selectedSpec, index }) => selectedSpec.id === currentSpec.id && !usedSelected.has(index));

    let match = candidates.find(
      ({ selectedSpec }) => normalizeFeatureText(selectedSpec.value) === normalizeFeatureText(currentSpec.value),
    );

    if (!match) {
      match = candidates
        .map((candidate) => ({
          ...candidate,
          score: overlapScore(currentSpec.value, candidate.selectedSpec.value),
        }))
        .filter((candidate) => candidate.score > 0)
        .sort((left, right) => right.score - left.score)[0];
    }

    if (match) {
      usedSelected.add(match.index);
    }

    rows.push({
      id: `${currentSpec.id}-${rows.length}`,
      label: currentSpec.label,
      currentValue: currentSpec.value,
      selectedValue: match?.selectedSpec.value ?? EMPTY_VALUE,
    });
  });

  selectedSpecs.forEach((selectedSpec, index) => {
    if (usedSelected.has(index)) {
      return;
    }
    rows.push({
      id: `${selectedSpec.id}-selected-${index}`,
      label: selectedSpec.label,
      currentValue: EMPTY_VALUE,
      selectedValue: selectedSpec.value,
    });
  });

  return rows;
}

export function parseQuantity(value = "") {
  for (const item of QUANTITY_PATTERNS) {
    const match = String(value).match(item.pattern);
    if (match) {
      return { amount: Number(match[1]), unit: item.unit };
    }
  }
  return null;
}

function formatDeltaAmount(amount, unit) {
  const rounded = Number.isInteger(amount) ? String(amount) : String(Math.round(amount * 10) / 10);
  if (unit === "inch") {
    return `${rounded}-inch`;
  }
  if (unit === "x") {
    return `${rounded}x`;
  }
  return `${rounded} ${unit}`;
}

export function buildQuantityDelta(currentValue, selectedValue) {
  const currentQty = parseQuantity(currentValue);
  const selectedQty = parseQuantity(selectedValue);
  if (!currentQty || !selectedQty || currentQty.unit !== selectedQty.unit) {
    return null;
  }

  const difference = currentQty.amount - selectedQty.amount;
  if (difference === 0) {
    return null;
  }

  const sign = difference > 0 ? "+" : "-";
  return {
    text: `${sign}${formatDeltaAmount(Math.abs(difference), currentQty.unit)}`,
    tone: difference > 0 ? "up" : "down",
  };
}

function releaseValue(product) {
  const value = getProductDateValue(product);
  return value ? formatCatalogDate(value) : EMPTY_VALUE;
}

function valuesDiffer(left, right) {
  return normalizeFeatureText(left) !== normalizeFeatureText(right);
}

export function buildCompareTable(currentProduct, selectedProduct) {
  const currentIsNewer = getNewerCompareSide(currentProduct, selectedProduct) === "left";
  const rows = [
    {
      id: "release",
      label: "Release",
      currentValue: releaseValue(currentProduct),
      selectedValue: releaseValue(selectedProduct),
      differs: valuesDiffer(releaseValue(currentProduct), releaseValue(selectedProduct)),
      delta: null,
    },
  ];

  pairSpecs(extractSpecs(currentProduct), extractSpecs(selectedProduct)).forEach((row) => {
    const differs = valuesDiffer(row.currentValue, row.selectedValue);
    let delta = buildQuantityDelta(row.currentValue, row.selectedValue);

    if (!delta && currentIsNewer && row.currentValue !== EMPTY_VALUE && row.selectedValue === EMPTY_VALUE) {
      delta = { text: "New", tone: "up" };
    }

    rows.push({
      ...row,
      differs,
      delta: differs ? delta : null,
    });
  });

  return rows;
}

export function getVisibleCompareRows(rows, differencesOnly) {
  if (!differencesOnly) {
    return rows;
  }

  const differing = rows.filter((row) => row.differs);
  return differing.length > 0 ? differing : rows;
}

export { EMPTY_VALUE };
