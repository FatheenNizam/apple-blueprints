const FEATURE_ICON_MATCHERS = [
  {
    id: "health",
    test: (text) => /\b(heart rate|temperature|ecg|blood oxygen|health|sensor)\b/i.test(text),
  },
  {
    id: "camera",
    test: (text) => /\b(camera|lens|telephoto|ultrawide|ultra wide|fusion|zoom|aperture|photo|video)\b/i.test(text) || /\b\d+\s*mp\b/i.test(text),
  },
  {
    id: "display",
    test: (text) =>
      /\b(display|screen|bezel|dynamic island|oled|retina|xdr|promotion|refresh|nits|brightness|always-on|always on)\b/i.test(text) ||
      /\b\d+\s*hz\b/i.test(text),
  },
  {
    id: "chip",
    test: (text) =>
      /\b(chip|cpu|gpu|neural|silicon|processor|performance|cooling|vapor)\b/i.test(text) ||
      /\b([am]\d{1,2}|h\d)\b/i.test(text),
  },
  {
    id: "battery",
    test: (text) => /\b(battery|charging|charge|charger|usb-c|usb c|magsafe|thunderbolt|power|lightning)\b/i.test(text),
  },
  {
    id: "audio",
    test: (text) => /\b(audio|anc|noise cancellation|spatial|speaker|transparency|adaptive audio|latency|microphone)\b/i.test(text),
  },
  {
    id: "connectivity",
    test: (text) => /\b(wi-?fi|5g|bluetooth|connectivity|modem|cellular|ultra wideband|satellite|nfc)\b/i.test(text),
  },
  {
    id: "design",
    test: (text) =>
      /\b(design|finish|colou?r|titanium|alumin(?:um|ium)|ceramic|glass|case|fit|thin|weight|body)\b/i.test(text),
  },
];

export function getFeatureIconId(feature = "") {
  const text = String(feature).trim();
  const match = FEATURE_ICON_MATCHERS.find((matcher) => matcher.test(text));
  return match?.id ?? "spark";
}
