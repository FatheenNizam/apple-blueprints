const FEATURE_CATEGORY_MATCHERS = [
  {
    id: "pricing",
    test: (text) => /\b(price|pricing|affordable|budget|cost|usd)\b/i.test(text) || /\$\s*\d/.test(text),
  },
  {
    id: "security",
    test: (text) =>
      /\b(privacy|security|safety|anti-stalking|anti stalking|tamper|lost mode|secure|encryption|protections?)\b/i.test(text),
  },
  {
    id: "health",
    test: (text) => /\b(heart rate|temperature|ecg|blood oxygen|health|sensors?|fitness|workout|activity)\b/i.test(text),
  },
  {
    id: "location",
    test: (text) =>
      /\b(precision finding|tracking|location|compass|gps|directions|finding range)\b/i.test(text),
  },
  {
    id: "memory",
    test: (text) => /\b(\d+\s*gb|ram|memory|storage|ssd)\b/i.test(text),
  },
  {
    id: "software",
    test: (text) => /\b(ios|macos|ipados|watchos|apple intelligence|siri)\b/i.test(text),
  },
  {
    id: "graphics",
    test: (text) => /\b(gpu|graphics)\b/i.test(text),
  },
  {
    id: "finishes",
    test: (text) => /\b(colou?rs?|finishes?)\b/i.test(text),
  },
  {
    id: "camera",
    test: (text) =>
      /\b(camera|lens|telephoto|ultrawide|ultra wide|fusion|zoom|aperture|photo|video)\b/i.test(text) ||
      /\b\d+\s*mp\b/i.test(text),
  },
  {
    id: "display",
    test: (text) =>
      /\b(display|screen|bezel|dynamic island|oled|retina|xdr|promotion|refresh|nits|brightness|always-on|always on)\b/i.test(
        text,
      ) || /\b\d+\s*hz\b/i.test(text),
  },
  {
    id: "chip",
    test: (text) =>
      /\b(chip|cpu|neural|silicon|processor|performance|cooling|vapor)\b/i.test(text) ||
      /\b([am]\d{1,2}|h\d)\b/i.test(text),
  },
  {
    id: "battery",
    test: (text) => /\b(battery|charging|charge|charger|magsafe|power|lightning)\b/i.test(text),
  },
  {
    id: "audio",
    test: (text) =>
      /\b(audio|anc|noise cancellation|spatial|speaker|transparency|adaptive audio|latency|microphone|volume)\b/i.test(text),
  },
  {
    id: "connectivity",
    test: (text) =>
      /\b(wi-?fi|5g|bluetooth|connectivity|modem|cellular|ultra[- ]?wideband|uwb|satellite|nfc|find my|wireless|network|thunderbolt|usb-c|usb c)\b/i.test(
        text,
      ),
  },
  {
    id: "design",
    test: (text) =>
      /\b(design|finish|titanium|alumin(?:um|ium)|ceramic|glass|case|fit|thin|weight|body)\b/i.test(text),
  },
];

export function getFeatureIconId(feature = "") {
  const text = String(feature).trim();
  const match = FEATURE_CATEGORY_MATCHERS.find((matcher) => matcher.test(text));
  return match?.id ?? "spark";
}
