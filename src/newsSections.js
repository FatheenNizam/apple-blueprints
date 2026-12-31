// An article body is a list of lines:
//   "## [wait] Worth waiting"   a heading; the word in brackets picks its colour and icon
//   "## [tip:gift] Which count" a tip also names the icon that fits what the section says
//   "products: a, b"            product pictures for that section (page addresses)
//   "figure: name | alt | caption"  our own graphic for that section: public/figures/<name>-light.svg and -dark.svg
//   "figure: file.jpg | alt | credit | source page"  another site's picture: public/figures/file.jpg, credit linked
//   anything else               a paragraph
export const NEWS_TONES = ["wait", "caution", "buy", "deal", "soon", "tip", "new"];
// What a tip can be about. News.jsx draws one icon for each. "idea" is for advice none of the others fits.
export const SECTION_ICONS = ["gift", "return", "package", "checklist", "time", "shop", "savings", "security", "settings", "download", "idea"];

export function parseBody(body = []) {
  const intro = [];
  const sections = [];
  for (const line of body) {
    const heading = line.match(/^## (?:\[(\w+)(?::([\w-]+))?\] )?(.+)$/);
    if (heading) {
      const tone = NEWS_TONES.includes(heading[1]) ? heading[1] : "tip";
      // Only a tip takes its own icon: the other colours' icons already say what they mean.
      const icon = tone === "tip" && SECTION_ICONS.includes(heading[2]) ? heading[2] : undefined;
      sections.push({ tone, ...(icon && { icon }), title: heading[3], paragraphs: [], products: [] });
    } else if (line.startsWith("products: ") && sections.length) {
      sections.at(-1).products.push(...line.slice("products: ".length).split(",").map((slug) => slug.trim()));
    } else if (line.startsWith("figure: ") && sections.length) {
      const [name, alt, caption, source] = line.slice("figure: ".length).split("|").map((part) => part.trim());
      (sections.at(-1).figures ??= []).push({ name, alt, caption, ...(source && { source }) });
    } else {
      (sections.at(-1)?.paragraphs ?? intro).push(line);
    }
  }
  return { intro, sections };
}

// What an article is about, from the headings it has. The first match wins.
const KIND_TONES = [
  ["deals", ["deal"]],
  ["rumor", ["soon"]],
  ["advice", ["wait", "caution", "buy"]],
];

export function articleKind(body) {
  const tones = new Set(parseBody(body).sections.map(({ tone }) => tone));
  return KIND_TONES.find(([, matches]) => matches.some((tone) => tones.has(tone)))?.[0] ?? "news";
}

export const VERDICT_TONES = ["wait", "caution", "buy", "soon"];
const ANSWERS = { wait: "Wait", caution: "Maybe wait", buy: "Good to buy" };
// More names than this are cut to the first three.
const NAMED = 5;

const listNames = (products) => {
  const names = products.map(({ name }) => name);
  if (names.length > NAMED) return `${names.slice(0, 3).join(", ")} and ${names.length - 3} more`;
  return names.length < 3 ? names.join(" and ") : `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
};

// The first sentence, plus the next one when the first is only a question.
const opening = (text = "") => {
  const [first = "", second = ""] = text.match(/[^.?!]+[.?!]+(\s|$)/g) ?? [text];
  return (first.trim().endsWith("?") ? `${first}${second}` : first).trim();
};

const dollars = (value) => `$${value.toLocaleString("en-US")}`;

function sectionFacts(section, listed, verdict) {
  const [paragraph] = section.paragraphs;
  if (!listed.length) return opening(paragraph);
  if (section.tone === "new") return paragraph ?? `${listNames(listed)}.`;
  if (section.tone === "deal") {
    const [best] = listed.filter((product) => product.deal).sort((a, b) => b.deal.percent - a.deal.percent);
    return best
      ? `Up to ${best.deal.percent}% off refurbished. The biggest saving is on ${best.name}, from ${dollars(best.deal.currentPrice)}.`
      : "Nothing in this list is in stock right now.";
  }
  const names = listNames(listed);
  if (section.tone === "wait" || section.tone === "caution") {
    const dates = new Set(listed.map(({ upcoming = "" }) => upcoming.match(/^New one rumored (.+)$/)?.[1]));
    const [date] = dates;
    if (dates.size !== 1 || !date) return `${names}.`;
    return `${names}. ${listed.length > 1 ? "New models are" : "A new model is"} rumored for ${date}.`;
  }
  if (section.tone === "buy" && verdict) {
    const prices = listed.map(({ price }) => Number(price?.match(/\$([\d,]+)/)?.[1].replace(/,/g, ""))).filter(Boolean);
    if (prices.length) return `${names}, from ${dollars(Math.min(...prices))}.`;
  }
  return `${names}.`;
}

// The article in a few lines, one per section, written from the same facts as the story.
export function tldrLines(sections, products) {
  const answers = sections.filter(({ tone, products: slugs }) => VERDICT_TONES.includes(tone) && slugs.length);
  // Short verdicts read best; headings are used when several share a colour (budgets, months).
  const distinct = new Set(answers.map(({ tone }) => tone)).size === answers.length;
  return sections.flatMap((section, index) => {
    const listed = section.products.map((slug) => products.find((product) => product.slug === slug)).filter(Boolean);
    const verdict = distinct && ANSWERS[section.tone];
    const label = (listed.length && verdict) || section.title;
    // A heading that already names its one product is followed by the reason instead.
    const named = listed.length === 1 && label.includes(listed[0].name) && section.paragraphs[0];
    const text = named ? opening(section.paragraphs[0]) : sectionFacts(section, listed, Boolean(verdict));
    return text ? [{ index, tone: section.tone, ...(section.icon && { icon: section.icon }), label: /[.?!]$/.test(label) ? label : `${label}:`, text }] : [];
  });
}
