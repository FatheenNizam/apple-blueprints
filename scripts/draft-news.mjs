// Drafts news articles from the site's own facts. No AI and no network calls.
// A draft has no "publishedVersion", so it stays off the site until someone approves it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getAvailability, getProductPriceDisplay } from "../src/productPricing.js";
import { PRODUCT_LINE_GROUPS, getEffectiveProductLine } from "../src/productLineHierarchy.js";
import { getProductReleaseCycle, pickPrimaryProduct } from "../src/releaseCycle.js";
import { catalogFromContent } from "./build-catalog-snapshot.mjs";
import { bestDeals, readDeals } from "./build-news.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { DEALS_PATH } from "./deals-lib.mjs";

const DAY = 24 * 60 * 60 * 1000;
export const ANNOUNCED_WINDOW_DAYS = 7;
// Only a move to a more cautious answer is news; higher is more cautious.
const CAUTION_RANK = { buy: 0, "mid-cycle": 0, caution: 1, wait: 2 };

const list = (names) => (names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`);
const longDate = (value) =>
  new Date(`${String(value).slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const fit = (text, max) => (text.length <= max ? text : `${text.slice(0, max - 1).replace(/\s+\S*$/, "")}…`);

function currentAdvice(products, now) {
  const advice = new Map();
  for (const product of products) {
    const { status, slug } = product.fields;
    if (status !== "released" || getAvailability(product) !== "current") continue;
    const cycle = getProductReleaseCycle(product, products, now);
    if (cycle && cycle.verdict in CAUTION_RANK) advice.set(slug, { product, cycle });
  }
  return advice;
}

function announcementArticle(date, items) {
  const names = items.map((p) => p.fields.productName);
  const who = names.length > 3 ? `${names.length} new products` : list(names);
  const body = items.flatMap(({ fields }) => {
    const facts = [`Announced ${longDate(fields.announcedDate)}.`];
    if (fields.releasedDate) facts.push(`Release date: ${longDate(fields.releasedDate)}.`);
    if (fields.startingPrice) facts.push(`Starts at $${Number(fields.startingPrice).toLocaleString("en-US")}.`);
    return [`## [new] ${fields.productName}`, facts.join(" "), ...(fields.description ? [fields.description] : []), `products: ${fields.slug}`];
  });
  const priced = items.every((p) => p.fields.startingPrice);
  return {
    slug: `${date}-apple-announces`,
    title: fit(`Apple announced ${who}`, 120),
    summary: fit(priced ? `Dates and starting prices for ${list(names)}.` : `What Apple announced: ${list(names)}.`, 250),
    body: [...body, "## [tip:time] Buy now or wait?", "Each product page shows whether to buy now or wait."],
    products: items.map((p) => p.fields.slug),
    socialPost: fit(`Apple announced ${who}. ${priced ? "Dates and starting prices:" : "The details:"}`, 256),
  };
}

function adviceArticle(date, changes) {
  const names = changes.map(({ product }) => product.fields.productName);
  const who = names.length > 3 ? `${names.length} Apple products` : list(names);
  return {
    slug: `${date}-time-to-wait`,
    title: fit(`Thinking of buying ${who}? Read this first`, 120),
    summary: fit(`Our buy or wait advice just changed for ${list(names)}.`, 250),
    body: [
      ...changes.flatMap(({ product, cycle }) => [
        `## [${cycle.verdict}] ${product.fields.productName}: ${cycle.verdictLabel}`,
        cycle.summary.text,
        `products: ${product.fields.slug}`,
      ]),
      "## [tip:shop] Need one today?",
      "Buy it if you need it now. Rumored dates can slip or turn out wrong.",
    ],
    products: changes.map(({ product }) => product.fields.slug),
    socialPost: fit(`Our buy or wait advice just changed for ${who}. Here is why:`, 256),
  };
}

// The monthly roundup covers devices, not accessories or displays: one card per product line.
const ROUNDUP_GROUPS = ["iphone", "mac", "ipad", "watch", "airpods", "vision", "home"];
const NOT_DEVICES = /Pencil|Keyboard|Remote/;
const ROUNDUP_SECTIONS = [
  ["wait", "Worth waiting", ["wait"], "A newer model looks close. If yours still works, we would wait."],
  ["caution", "Maybe wait", ["caution"], "These could be updated in the next few months. Wait if it is easy for you to."],
  ["buy", "Good to buy", ["buy", "mid-cycle"], "No replacement looks close, so these are fine to buy."],
];

const DEVICE_LINES = ROUNDUP_GROUPS.flatMap((id) => PRODUCT_LINE_GROUPS.find((group) => group.id === id).subLines).filter(
  (line) => !NOT_DEVICES.test(line),
);
const monthName = (date) => longDate(date).split(" ")[0];

// The main product of each line, in the order the lines are listed.
function onePerLine(items, lineOrder) {
  const lines = Map.groupBy(items, ({ product }) => getEffectiveProductLine(product));
  return lineOrder
    .filter((line) => lines.has(line))
    .map((line) => {
      const current = lines.get(line).filter(({ cycle }) => !cycle.isSuperseded);
      const product = pickPrimaryProduct(current.map((item) => item.product));
      return current.find((item) => item.product === product);
    })
    .filter(Boolean);
}

function roundupArticle(date, advice) {
  const picks = onePerLine([...advice.values()], DEVICE_LINES);
  if (picks.length === 0) return null;

  const sections = ROUNDUP_SECTIONS.map(([tone, title, verdicts, text]) => ({
    tone,
    title,
    text,
    slugs: picks.filter(({ cycle }) => verdicts.includes(cycle.verdict)).map(({ product }) => product.fields.slug),
  })).filter(({ slugs }) => slugs.length > 0);
  const [year] = date.split("-");
  const month = monthName(date);
  return {
    slug: `${date}-buy-now-or-wait-${month.toLowerCase()}`,
    title: `Buy now or wait? Apple's lineup this ${month}`,
    summary: `Which Apple products to buy now and which to wait for, as of ${month} ${year}.`,
    body: [
      ...sections.flatMap(({ tone, title, text, slugs }) => [`## [${tone}] ${title}`, text, `products: ${slugs.join(", ")}`]),
      "## [tip:shop] Need one today?",
      "Buy it. A product that works for you now is worth more than one that has not been announced. Rumored dates can slip or turn out wrong.",
    ],
    products: sections.flatMap(({ slugs }) => slugs),
    socialPost: `Buying something from Apple in ${month}? Here is what to get now and what to wait for.`,
  };
}

export const DEALS_SHOWN = 9;

// The biggest refurbished savings on offer this week, one card per product.
function dealsArticle(date, products, deals) {
  const bySlug = new Map(products.map((product) => [product.fields.slug, product]));
  const top = [...bestDeals(deals)]
    .filter(([slug]) => bySlug.has(slug))
    .sort(([a, x], [b, y]) => y.savingsPercent - x.savingsPercent || a.localeCompare(b))
    .slice(0, DEALS_SHOWN);
  if (top.length < 3) return null;
  const day = longDate(date).replace(/, \d{4}$/, "");
  const most = Math.round(top[0][1].savingsPercent);
  return {
    slug: `${date}-refurbished-deals`,
    title: `Refurbished Apple deals this week: ${day}`,
    summary: `Save up to ${most}% on Apple Certified Refurbished, compared with the original price Apple lists.`,
    body: [
      "## [deal] Biggest savings now",
      "These are sold by Apple, inspected and cleaned, with Apple's one-year warranty. Stock comes and goes quickly.",
      `products: ${top.map(([slug]) => slug).join(", ")}`,
      "## [tip:checklist] Before you buy",
      "A newer model may be out or on the way. Open a product to check our buy or wait advice.",
    ],
    products: top.map(([slug]) => slug),
    socialPost: `Apple Certified Refurbished deals this week: save up to ${most}%. Here is what is in stock.`,
  };
}

// Rumored and announced products that are not out yet, grouped by the month expected.
function comingSoonArticle(date, products) {
  const upcoming = products
    .filter(({ fields }) => ["rumored", "announced"].includes(fields.status) && String(fields.releasedDate).slice(0, 10) > date)
    .sort((a, b) => a.fields.releasedDate.localeCompare(b.fields.releasedDate) || a.fields.slug.localeCompare(b.fields.slug));
  if (upcoming.length === 0) return null;
  const months = Map.groupBy(upcoming, ({ fields }) => `${monthName(fields.releasedDate)} ${fields.releasedDate.slice(0, 4)}`);
  const first = [...months.keys()][0];
  return {
    slug: `${date}-coming-soon`,
    title: `What Apple is rumored to release next`,
    summary: `The products we expect from Apple next, starting ${first}. Rumored names and dates can change.`,
    body: [
      ...[...months].flatMap(([month, items]) => [`## [soon] ${month}`, `products: ${items.map((p) => p.fields.slug).join(", ")}`]),
      "## [tip:time] Should you wait?",
      "Only if what you have still works. A rumor is not a promise, and dates often move.",
    ],
    products: upcoming.map((p) => p.fields.slug),
    socialPost: `What is Apple expected to release next? Here is the list, starting ${first}. Rumors, not promises.`,
  };
}

export const BUDGETS = [
  ["Under $200", 0, 200],
  ["$200 to $500", 200, 500],
  ["$500 to $1,000", 500, 1000],
];

// What is fine to buy now at each budget, by starting price.
function budgetArticle(date, advice) {
  const picks = onePerLine(
    [...advice.values()].filter(({ cycle }) => ["buy", "mid-cycle"].includes(cycle.verdict)),
    [...DEVICE_LINES, "AirTag"],
  ).map(({ product }) => ({ slug: product.fields.slug, price: getProductPriceDisplay(product).amount }));
  const sections = BUDGETS.map(([title, from, to]) => ({
    title,
    slugs: picks
      .filter(({ price }) => price >= from && price < to)
      .sort((a, b) => a.price - b.price)
      .map(({ slug }) => slug),
  })).filter(({ slugs }) => slugs.length > 0);
  if (sections.length === 0) return null;
  const month = monthName(date);
  return {
    slug: `${date}-apple-by-budget`,
    title: "What to buy from Apple under $200, $500 and $1,000",
    summary: `Products that are fine to buy in ${month} ${date.slice(0, 4)}, sorted by their starting price.`,
    body: [
      ...sections.flatMap(({ title, slugs }) => [`## [buy] ${title}`, `products: ${slugs.join(", ")}`]),
      "## [tip:savings] Spend less",
      "Not on the list? It may be close to being replaced, so we left it off. Apple Certified Refurbished is often cheaper than new.",
    ],
    products: sections.flatMap(({ slugs }) => slugs),
    socialPost: `Shopping for something Apple? Here is what is fine to buy under $200, $500 and $1,000 this ${month}.`,
  };
}

// The Monday of the week a date is in.
const weekOf = (date) => {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
  return day.toISOString().slice(0, 10);
};

// Returns the drafts to create and what to remember for next time.
export function draftNews({ products, deals = [], state, now = new Date() }) {
  const today = now.toISOString().slice(0, 10);
  const advice = currentAdvice(products, now);
  const recent = products.filter(({ fields }) => {
    if (!["announced", "released"].includes(fields.status) || !fields.announcedDate) return false;
    const age = (Date.parse(today) - Date.parse(fields.announcedDate.slice(0, 10))) / DAY;
    return age >= 0 && age <= ANNOUNCED_WINDOW_DAYS;
  });

  const month = today.slice(0, 7);
  const week = weekOf(today);
  const drafts = [];
  // The very first run only takes note of where things stand.
  if (state) {
    const fresh = recent.filter((p) => !state.announced.includes(p.fields.slug));
    const byDate = Map.groupBy(fresh, (p) => p.fields.announcedDate.slice(0, 10));
    for (const [date, items] of byDate) drafts.push(announcementArticle(date, items));

    const changes = [...advice]
      .filter(([slug, { cycle }]) => slug in state.advice && CAUTION_RANK[cycle.verdict] > CAUTION_RANK[state.advice[slug]])
      .map(([, value]) => value);
    if (changes.length) drafts.push(adviceArticle(today, changes));

    // One "buy now or wait" roundup a month, on the first run of that month.
    const monthly = [
      ["roundup", () => roundupArticle(today, advice)],
      ["soon", () => comingSoonArticle(today, products)],
      ["budget", () => budgetArticle(today, advice)],
    ].map(([key, make]) => (state[key] === month ? null : make()));
    // Deals are weekly: on the first run of the week.
    const weekly = state.deals >= week ? null : dealsArticle(today, products, deals);
    drafts.push(...[...monthly, weekly].filter(Boolean));
  }

  return {
    drafts: drafts.map((draft) => ({ ...draft, date: today })),
    state: {
      ...state,
      roundup: month,
      soon: month,
      budget: month,
      deals: state?.deals > week ? state.deals : week,
      announced: [...new Set([...(state?.announced ?? []), ...recent.map((p) => p.fields.slug)])].sort(),
      advice: Object.fromEntries([...advice].map(([slug, { cycle }]) => [slug, cycle.verdict]).sort()),
    },
  };
}

export const STATE_FILE = "news-state.json";
const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

export async function runDraftNews({ contentDir = CONTENT_DIR, dealsPath = DEALS_PATH, now = new Date() } = {}) {
  const stateFile = path.join(contentDir, STATE_FILE);
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, "utf8")) : null;
  const products = catalogFromContent(loadContent(contentDir)).products.items;
  const result = draftNews({ products, deals: await readDeals(dealsPath), state, now });
  const dir = path.join(contentDir, "entries", "article");
  fs.mkdirSync(dir, { recursive: true });
  const written = [];
  for (const { slug, title, date, summary, body, products: mentioned, socialPost } of result.drafts) {
    const file = path.join(dir, `${slug}.json`);
    if (fs.existsSync(file)) continue;
    const fields = { title, slug, date, summary, body, products: mentioned, socialPost };
    fs.writeFileSync(file, toJson({ id: `news-${slug}`, version: 1, createdAt: now.toISOString(), updatedAt: now.toISOString(), fields }));
    written.push(slug);
  }
  fs.writeFileSync(stateFile, toJson(result.state));
  return written;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const written = await runDraftNews();
  console.log(written.length ? `Drafted: ${written.join(", ")}` : "No news to draft.");
}
