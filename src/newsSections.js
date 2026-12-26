// An article body is a list of lines:
//   "## [wait] Worth waiting"   a heading; the word in brackets picks its colour and icon
//   "products: a, b"            product pictures for that section (page addresses)
//   anything else               a paragraph
export const NEWS_TONES = ["wait", "caution", "buy", "deal", "soon", "tip", "new"];

export function parseBody(body = []) {
  const intro = [];
  const sections = [];
  for (const line of body) {
    const heading = line.match(/^## (?:\[(\w+)\] )?(.+)$/);
    if (heading) {
      const tone = NEWS_TONES.includes(heading[1]) ? heading[1] : "tip";
      sections.push({ tone, title: heading[2], paragraphs: [], products: [] });
    } else if (line.startsWith("products: ") && sections.length) {
      sections.at(-1).products.push(...line.slice("products: ".length).split(",").map((slug) => slug.trim()));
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
