// An article body is a list of lines:
//   "## [wait] Worth waiting"   a heading; the word in brackets picks its colour and icon
//   "products: a, b"            product pictures for that section (page addresses)
//   anything else               a paragraph
export const NEWS_TONES = ["wait", "caution", "buy", "tip", "new"];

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

// Articles with buy or wait sections are advice; the rest are news.
export const articleKind = (body) =>
  parseBody(body).sections.some(({ tone }) => ["wait", "caution", "buy"].includes(tone)) ? "advice" : "news";
