const FEATURE_CATEGORY_MATCHERS = [
  {
    id: "memory",
    label: "Memory",
    test: (text) => /\b(\d+\s*gb|ram|memory|storage|ssd)\b/i.test(text),
  },
  {
    id: "software",
    label: "Software",
    test: (text) => /\b(ios|macos|ipados|watchos|apple intelligence|siri)\b/i.test(text),
  },
  {
    id: "graphics",
    label: "Graphics",
    test: (text) => /\b(gpu|graphics)\b/i.test(text),
  },
  {
    id: "finishes",
    label: "Finishes",
    test: (text) => /\b(colou?rs?|finishes?)\b/i.test(text),
  },
  {
    id: "health",
    label: "Health",
    test: (text) => /\b(heart rate|temperature|ecg|blood oxygen|health|sensor)\b/i.test(text),
  },
  {
    id: "camera",
    label: "Camera",
    test: (text) => /\b(camera|lens|telephoto|ultrawide|ultra wide|fusion|zoom|aperture|photo|video)\b/i.test(text) || /\b\d+\s*mp\b/i.test(text),
  },
  {
    id: "display",
    label: "Display",
    test: (text) =>
      /\b(display|screen|bezel|dynamic island|oled|retina|xdr|promotion|refresh|nits|brightness|always-on|always on)\b/i.test(text) ||
      /\b\d+\s*hz\b/i.test(text),
  },
  {
    id: "chip",
    label: "Chip",
    test: (text) =>
      /\b(chip|cpu|neural|silicon|processor|performance|cooling|vapor)\b/i.test(text) ||
      /\b([am]\d{1,2}|h\d)\b/i.test(text),
  },
  {
    id: "battery",
    label: "Battery",
    test: (text) => /\b(battery|charging|charge|charger|usb-c|usb c|magsafe|thunderbolt|power|lightning)\b/i.test(text),
  },
  {
    id: "audio",
    label: "Audio",
    test: (text) => /\b(audio|anc|noise cancellation|spatial|speaker|transparency|adaptive audio|latency|microphone)\b/i.test(text),
  },
  {
    id: "connectivity",
    label: "Connectivity",
    test: (text) => /\b(wi-?fi|5g|bluetooth|connectivity|modem|cellular|ultra wideband|satellite|nfc)\b/i.test(text),
  },
  {
    id: "design",
    label: "Design",
    test: (text) =>
      /\b(design|finish|titanium|alumin(?:um|ium)|ceramic|glass|case|fit|thin|weight|body)\b/i.test(text),
  },
];

export function getFeatureCategory(feature = "") {
  const text = String(feature).trim();
  const match = FEATURE_CATEGORY_MATCHERS.find((matcher) => matcher.test(text));
  return match ?? { id: "spark", label: "Highlight" };
}

export function getFeatureIconId(feature = "") {
  return getFeatureCategory(feature).id;
}
