// Instagram-sized pictures (1080x1350): a headline and up to four products, in the site's fonts and colors.
// Every published article gets one; content/social.json can add more ("cards"). Written to public/media.
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { newsFromContent } from "./build-news.mjs";
import { CONTENT_DIR } from "./content-store.mjs";

const fonts = resolve(dirname(fileURLToPath(import.meta.url)), "..", "assets", "fonts");
const HEADING = { font: "Space Grotesk Bold", fontfile: join(fonts, "SpaceGrotesk-Bold.ttf") };
const BODY = { font: "IBM Plex Sans Medium", fontfile: join(fonts, "IBMPlexSans-Medium.ttf") };
const WIDTH = 1080;
const HEIGHT = 1350;
const MARGIN = 72;

export function cardList(content, settings = {}) {
  const articles = newsFromContent(content);
  const bySlug = new Map(articles.map((article) => [article.slug, article]));
  const automatic = articles.filter((article) => article.distribute !== false).map(({ slug, title }) => ({ id: slug, article: slug, label: "News", headline: title }));
  return [...automatic, ...(settings.cards ?? [])].flatMap((card) => {
    const article = bySlug.get(card.article);
    if (!article) return [];
    const wanted = card.products
      ? card.products.map((slug) => article.products.find((product) => product.slug === slug)).filter(Boolean)
      : article.products;
    return [{ ...card, products: wanted.filter((product) => product.image).slice(0, 4) }];
  });
}

const escapeMarkup = (text) => String(text).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

async function words(text, { font, fontfile }, size, color, width = WIDTH - 2 * MARGIN, align = "left") {
  const { data, info } = await sharp({
    text: { text: `<span foreground="${color}">${escapeMarkup(text)}</span>`, font: `${font} ${size}`, fontfile, width, align, dpi: 72, rgba: true },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { input: data, width: info.width, height: info.height };
}

const box = (width, height, radius, fill) =>
  Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><rect width="${width}" height="${height}" rx="${radius}" fill="${fill}"/></svg>`);

const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#dcebff"/><stop offset="1" stop-color="#efe2fb"/>
    </linearGradient></defs>
    <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#g)"/>
  </svg>`,
);

export async function renderCard(card, { contentDir = CONTENT_DIR } = {}) {
  const layers = [];
  const put = (layer, left, top) => layers.push({ input: layer.input, left: Math.round(left), top: Math.round(top) });

  const label = await words(card.label.toUpperCase(), BODY, 30, "#0058b0");
  put({ input: box(label.width + 48, 64, 32, "#ffffff") }, MARGIN, MARGIN);
  put(label, MARGIN + 24, MARGIN + (64 - label.height) / 2);

  const headline = await words(card.headline, HEADING, 80, "#1d1d1f");
  put(headline, MARGIN, 180);
  let top = 180 + headline.height + 36;
  if (card.note) {
    const note = await words(card.note, BODY, 36, "#515154");
    put(note, MARGIN, top);
    top += note.height + 28;
  }

  // Products in white tiles: one row for two, two rows for three or four.
  const count = card.products.length;
  const bottom = HEIGHT - 150;
  const rows = count > 2 ? 2 : 1;
  const gap = 24;
  const tileWidth = (WIDTH - 2 * MARGIN - gap) / 2;
  const tileHeight = Math.min(440, Math.floor((bottom - top - gap * (rows - 1)) / rows));
  if (tileHeight < 220) throw new Error(`The headline of card ${card.id} is too long to leave room for pictures.`);
  const first = top + (bottom - top - rows * tileHeight - gap * (rows - 1)) / 2;
  for (const [index, product] of card.products.entries()) {
    const row = Math.floor(index / 2);
    const alone = index === count - 1 && count % 2 === 1;
    const left = alone ? (WIDTH - tileWidth) / 2 : MARGIN + (index % 2) * (tileWidth + gap);
    const y = first + row * (tileHeight + gap);
    put({ input: box(Math.round(tileWidth), tileHeight, 36, "#ffffff") }, left, y);
    const name = await words(product.name, BODY, 26, "#1d1d1f", Math.round(tileWidth) - 40, "centre");
    const { data, info } = await sharp(join(contentDir, "media", product.image.replace("/media/", "")))
      .resize({ width: Math.round(tileWidth) - 80, height: tileHeight - name.height - 72, fit: "inside" })
      .png()
      .toBuffer({ resolveWithObject: true });
    put({ input: data }, left + (tileWidth - info.width) / 2, y + 24 + (tileHeight - name.height - 72 - info.height) / 2);
    put(name, left + (tileWidth - name.width) / 2, y + tileHeight - name.height - 24);
  }

  const site = await words("appleblueprints.com", HEADING, 40, "#1d1d1f");
  put(site, (WIDTH - site.width) / 2, HEIGHT - 100);
  return sharp(background).composite(layers).jpeg({ quality: 88 }).toBuffer();
}
