// Drafts news articles from the site's own facts. No AI and no network calls.
// A draft has no "publishedVersion", so it stays off the site until someone approves it.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getAvailability } from "../src/productPricing.js";
import { PRODUCT_LINE_GROUPS, getEffectiveProductLine } from "../src/productLineHierarchy.js";
import { getProductReleaseCycle, pickPrimaryProduct } from "../src/releaseCycle.js";
import { catalogFromContent } from "./build-catalog-snapshot.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";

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
    body: [...body, "## [tip] Buy now or wait?", "Each product page shows whether to buy now or wait."],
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
      "## [tip] Need one today?",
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

function roundupArticle(date, advice) {
  const lines = Map.groupBy([...advice.values()], ({ product }) => getEffectiveProductLine(product));
  const picks = ROUNDUP_GROUPS.flatMap((id) => PRODUCT_LINE_GROUPS.find((group) => group.id === id).subLines)
    .filter((line) => lines.has(line) && !NOT_DEVICES.test(line))
    .map((line) => {
      const current = lines.get(line).filter(({ cycle }) => !cycle.isSuperseded);
      const product = pickPrimaryProduct(current.map((item) => item.product));
      return current.find((item) => item.product === product);
    })
    .filter(Boolean);
  if (picks.length === 0) return null;

  const sections = ROUNDUP_SECTIONS.map(([tone, title, verdicts, text]) => ({
    tone,
    title,
    text,
    slugs: picks.filter(({ cycle }) => verdicts.includes(cycle.verdict)).map(({ product }) => product.fields.slug),
  })).filter(({ slugs }) => slugs.length > 0);
  const [year] = date.split("-");
  const month = longDate(date).split(" ")[0];
  return {
    slug: `${date}-buy-now-or-wait-${month.toLowerCase()}`,
    title: `Buy now or wait? Apple's lineup this ${month}`,
    summary: `Which Apple products to buy now and which to wait for, as of ${month} ${year}.`,
    body: [
      ...sections.flatMap(({ tone, title, text, slugs }) => [`## [${tone}] ${title}`, text, `products: ${slugs.join(", ")}`]),
      "## [tip] Need one today?",
      "Buy it. A product that works for you now is worth more than one that has not been announced. Rumored dates can slip or turn out wrong.",
    ],
    products: sections.flatMap(({ slugs }) => slugs),
    socialPost: `Buying something from Apple in ${month}? Here is what to get now and what to wait for.`,
  };
}

// Returns the drafts to create and what to remember for next time.
export function draftNews({ products, state, now = new Date() }) {
  const today = now.toISOString().slice(0, 10);
  const advice = currentAdvice(products, now);
  const recent = products.filter(({ fields }) => {
    if (!["announced", "released"].includes(fields.status) || !fields.announcedDate) return false;
    const age = (Date.parse(today) - Date.parse(fields.announcedDate.slice(0, 10))) / DAY;
    return age >= 0 && age <= ANNOUNCED_WINDOW_DAYS;
  });

  const month = today.slice(0, 7);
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
    const roundup = state.roundup === month ? null : roundupArticle(today, advice);
    if (roundup) drafts.push(roundup);
  }

  return {
    drafts: drafts.map((draft) => ({ ...draft, date: today })),
    state: {
      ...state,
      roundup: month,
      announced: [...new Set([...(state?.announced ?? []), ...recent.map((p) => p.fields.slug)])].sort(),
      advice: Object.fromEntries([...advice].map(([slug, { cycle }]) => [slug, cycle.verdict]).sort()),
    },
  };
}

export const STATE_FILE = "news-state.json";
const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function runDraftNews({ contentDir = CONTENT_DIR, now = new Date() } = {}) {
  const stateFile = path.join(contentDir, STATE_FILE);
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, "utf8")) : null;
  const products = catalogFromContent(loadContent(contentDir)).products.items;
  const result = draftNews({ products, state, now });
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
  const written = runDraftNews();
  console.log(written.length ? `Drafted: ${written.join(", ")}` : "No news to draft.");
}
