// "Which should I buy?" pages. Specs were read from Apple's spec pages on CHECKED_ON.
// Prices, pictures and Buy/Wait advice are not written here: they come from the catalog, so they stay current.
// Keep dollar amounts out of this file for the same reason.

export const CHECKED_ON = "December 26, 2026";
export const GUIDES_PATH = "/guides";
export const HOW_WE_DECIDE_PATH = "/how-we-decide";

export const GUIDES = [
  {
    slug: "ipad-vs-ipad-air",
    title: "iPad or iPad Air: which should you buy?",
    linkLabel: "iPad or iPad Air?",
    description: "iPad (A16) and the 11-inch iPad Air (M4) compared in plain words: price, screen, speed and Apple Pencil.",
    answer:
      "Get the iPad for web, video, schoolwork and family use. Pay more for the iPad Air if you want Apple Intelligence, draw with Apple Pencil Pro, or plan to keep it for many years.",
    products: ["ipad-a16", "ipad-air-11-inch-m4"],
    names: ["iPad", "iPad Air"],
    reasons: [
      ["You want the lowest price", "Browsing, video, notes and games are your main uses", "You already own a first-generation Apple Pencil"],
      ["You want Apple Intelligence", "You draw or write a lot and want Apple Pencil Pro", "You edit photos or video, or keep several apps busy"],
    ],
    rows: [
      ["Screen size", ["11-inch", "11-inch"]],
      ["Screen finish", ["Standard glass", "Less glare, no gap under the glass, richer color"]],
      ["Chip", ["A16", "M4, much more powerful"]],
      ["Memory", ["Not listed by Apple", "12GB"]],
      ["Starting storage", ["128GB", "128GB"]],
      ["Apple Intelligence", ["No", "Yes"]],
      ["Apple Pencil", ["USB-C or 1st generation", "Pro or USB-C"]],
      ["Wi-Fi", ["Wi-Fi 6", "Wi-Fi 7"]],
      ["Weight (Wi-Fi model)", ["1.05 lb (477 g)", "1.02 lb (464 g)"]],
    ],
    sources: [
      ["iPad specs", "https://www.apple.com/ipad-11/specs/"],
      ["iPad Air specs", "https://www.apple.com/ipad-air/specs/"],
      ["Apple Intelligence devices", "https://www.apple.com/apple-intelligence/"],
    ],
  },
  {
    slug: "macbook-neo-vs-macbook-air",
    title: "MacBook Neo or MacBook Air: which is right for a student?",
    linkLabel: "MacBook Neo or MacBook Air?",
    description: "MacBook Neo and the 13-inch MacBook Air (M5) compared for students: price, memory, battery, screen and ports.",
    answer:
      "The MacBook Neo is enough for essays, slides, browsing and video calls. Choose the MacBook Air if your course uses heavier apps, you want longer battery life, or you need it to last well beyond your studies.",
    products: ["macbook-neo", "macbook-air-13-inch-m5"],
    names: ["MacBook Neo", "MacBook Air"],
    reasons: [
      ["Your budget matters most", "Your work is mostly writing, browsing and streaming", "You use one external screen at most"],
      ["You edit video, code, or use design apps", "You want more memory and storage from the start", "You want MagSafe charging and two fast ports"],
    ],
    rows: [
      ["Screen size", ["13.0-inch", "13.6-inch"]],
      ["Chip", ["A18 Pro (the kind used in iPhone)", "M5"]],
      ["Memory", ["8GB", "16GB"]],
      ["Starting storage", ["256GB", "512GB"]],
      ["Wireless web battery life", ["Up to 11 hours", "Up to 15 hours"]],
      ["Touch ID", ["On the 512GB model only", "Yes"]],
      ["Camera", ["1080p", "12MP Center Stage"]],
      ["External screens", ["One", "Up to two"]],
      ["Ports", ["Two USB-C (one slower), headphone jack", "Two Thunderbolt 4, MagSafe, headphone jack"]],
      ["Weight", ["2.7 lb (1.23 kg)", "2.7 lb (1.23 kg)"]],
    ],
    sources: [
      ["MacBook Neo specs", "https://www.apple.com/macbook-neo/specs/"],
      ["MacBook Air specs", "https://www.apple.com/macbook-air/specs/"],
    ],
  },
  {
    slug: "iphone-17e-vs-iphone-17",
    title: "iPhone 17e or iPhone 17: is the extra money worth it?",
    linkLabel: "iPhone 17e or iPhone 17?",
    description: "iPhone 17e and iPhone 17 compared in plain words: screen, cameras, battery, charging and price.",
    answer:
      "The iPhone 17 is worth it if you care about the screen or take lots of photos. The iPhone 17e is the sensible pick if you want a current iPhone with the same main chip and starting storage for less.",
    products: ["iphone-17e", "iphone-17"],
    names: ["iPhone 17e", "iPhone 17"],
    reasons: [
      ["You want to spend less", "One good rear camera is enough", "You prefer a slightly smaller, lighter phone"],
      ["You want smoother scrolling and an always-on screen", "You want an ultra wide camera for tight spaces and groups", "You want longer battery life and faster charging"],
    ],
    rows: [
      ["Screen size", ["6.1-inch", "6.3-inch"]],
      ["Smooth 120Hz (ProMotion)", ["No", "Yes"]],
      ["Always-on screen", ["No", "Yes"]],
      ["Chip", ["A19", "A19, with one more graphics core"]],
      ["Starting storage", ["256GB", "256GB"]],
      ["Rear cameras", ["48MP main", "48MP main and 48MP ultra wide"]],
      ["Front camera", ["12MP", "18MP Center Stage"]],
      ["Video playback", ["Up to 26 hours", "Up to 30 hours"]],
      ["MagSafe charging", ["Up to 15W", "Up to 25W"]],
      ["Weight", ["5.96 oz (169 g)", "6.24 oz (177 g)"]],
    ],
    sources: [
      ["iPhone 17e specs", "https://www.apple.com/iphone-17e/specs/"],
      ["iPhone 17 specs", "https://www.apple.com/iphone-17/specs/"],
    ],
  },
  {
    slug: "apple-watch-se-vs-series-12",
    title: "Apple Watch SE or Series 12: which should you get?",
    linkLabel: "Apple Watch SE or Series 12?",
    description: "Apple Watch SE 3 and Series 12 compared: health features, battery life, charging, screen and price.",
    answer:
      "Get the SE for notifications, workouts, sleep tracking and safety features. Get the Series 12 if you want ECG, blood oxygen, high blood pressure alerts or a full day of battery.",
    products: ["apple-watch-se-3rd-generation", "apple-watch-series-12"],
    names: ["Watch SE 3", "Series 12"],
    reasons: [
      ["It is your first Apple Watch", "You mostly want fitness rings, alerts and Apple Pay", "It is for a child or a family member who wants the basics"],
      ["You want the deeper heart and health tracking", "You want longer battery life and quicker charging", "You want a bigger, brighter screen"],
    ],
    rows: [
      ["Case sizes", ["40mm or 44mm", "42mm or 46mm"]],
      ["ECG and blood oxygen", ["No", "Yes"]],
      ["High blood pressure alerts", ["No", "Yes"]],
      ["Sleep apnea alerts", ["Yes", "Yes"]],
      ["Fall and crash detection", ["Yes", "Yes"]],
      ["Always-on screen", ["Yes", "Yes"]],
      ["Peak brightness", ["1,000 nits", "2,000 nits"]],
      ["Battery life", ["Up to 18 hours", "Up to 24 hours"]],
      ["Charge to 80%", ["About 45 minutes", "About 30 minutes"]],
    ],
    sources: [
      ["Watch SE 3 specs", "https://www.apple.com/apple-watch-se-3/specs/"],
      ["Series 12 specs", "https://www.apple.com/apple-watch-series-12/specs/"],
    ],
  },
  {
    slug: "airpods-5-vs-airpods-pro-3",
    title: "AirPods 5 or AirPods Pro 3: which should you buy?",
    linkLabel: "AirPods 5 or AirPods Pro 3?",
    description: "AirPods 5 and AirPods Pro 3 compared: fit, noise cancellation, battery life, health features and price.",
    answer:
      "Choose AirPods 5 if you dislike tips inside your ears. Choose AirPods Pro 3 if you want a sealed fit for noisy places, longer listening, heart rate tracking or the hearing features.",
    products: ["airpods-5", "airpods-pro-3rd-generation"],
    names: ["AirPods 5", "AirPods Pro 3"],
    reasons: [
      ["You prefer an open fit that rests in your ear", "You want to spend less", "You want a smaller charging case"],
      ["You commute or fly and want a sealed fit", "You want heart rate tracking during workouts", "You want the Hearing Test and Hearing Aid features"],
    ],
    rows: [
      ["Fit", ["Open, no ear tips", "In-ear, five tip sizes"]],
      ["Noise cancellation", ["Yes", "Yes"]],
      ["Listening per charge, noise cancelling on", ["Up to 4 hours", "Up to 8 hours"]],
      ["Total with case", ["Up to 20 hours", "Up to 24 hours"]],
      ["Heart rate during workouts", ["No", "Yes"]],
      ["Hearing Test and Hearing Aid", ["No", "Yes"]],
      ["Dust, sweat and water resistance", ["IP57", "IP57"]],
      ["Wireless charging case", ["Extra-cost version", "Included (MagSafe)"]],
    ],
    note: "The AirPods 5 version with a wireless charging case costs more and adds an hour or two of battery life.",
    sources: [
      ["AirPods 5 specs", "https://www.apple.com/airpods-5/specs/"],
      ["AirPods Pro 3 specs", "https://www.apple.com/airpods-pro/specs/"],
    ],
  },
];

export function getGuide(slug) {
  return GUIDES.find((guide) => guide.slug === slug) ?? null;
}

// "/guides" is the list, "/guides/<slug>" one comparison. Anything else is not ours.
export function getGuideSlugFromPath(path = "") {
  const match = String(path).match(/^\/guides\/([^/]+)$/);
  return match ? match[1] : null;
}

export function getGuidePaths() {
  return [GUIDES_PATH, HOW_WE_DECIDE_PATH, ...GUIDES.map((guide) => `${GUIDES_PATH}/${guide.slug}`)];
}
