// Prepares the product pictures from content/media into public/media (not committed).
import { copyFile, mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_HEIGHTS, IMAGE_WIDTHS, TILE_BOX, TILE_DENSITIES } from "../src/imageUrl.js";
import { newsFromContent } from "./build-news.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { cardList, renderCard } from "./social-cards.mjs";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "..", "public/media");
// Resized copies are kept in node_modules/.cache, which the host reuses between builds.
const cache = resolve(dirname(fileURLToPath(import.meta.url)), "..", "node_modules/.cache/media");
await mkdir(out, { recursive: true });
await mkdir(cache, { recursive: true });
const content = loadContent();
const { assets } = content;
const exists = (file) => stat(file).then(() => true, () => false);

async function prepare({ file }) {
  const source = join(CONTENT_DIR, "media", file);
  await copyFile(source, join(out, file));
  const base = file.replace(/\.\w+$/, "");
  const sizes = [
    ...IMAGE_HEIGHTS.map((height) => [`${base}-h${height}.webp`, { height }]),
    ...IMAGE_WIDTHS.map((width) => [`${base}-w${width}.webp`, { width }]),
    ...TILE_DENSITIES.map((d) => [`${base}-tile${d}.webp`, { width: TILE_BOX.width * d, height: TILE_BOX.height * d, fit: "inside" }]),
  ];
  for (const [name, size] of sizes) {
    const cached = join(cache, name);
    if (!(await exists(cached))) await sharp(source).resize({ ...size, withoutEnlargement: true }).webp({ quality: 80 }).toFile(cached);
    await copyFile(cached, join(out, name));
  }
}

const list = Object.values(assets);
for (let i = 0; i < list.length; i += 8) await Promise.all(list.slice(i, i + 8).map(prepare));
console.log(`Prepared ${list.length} pictures.`);

// The picture shown when an article is shared: its own picture, or its first products side by side, on a soft colour.
const background = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#dcebff"/><stop offset="1" stop-color="#efe2fb"/>
    </linearGradient></defs>
    <rect width="1200" height="630" fill="url(#g)"/>
  </svg>`,
);
for (const article of newsFromContent(content)) {
  const pictured = article.picture
    ? [article.picture]
    : article.products.filter((product) => product.image).slice(0, 4).map((product) => product.image);
  if (!pictured.length) continue;
  const slot = Math.floor(1120 / pictured.length);
  const layers = await Promise.all(
    pictured.map(async (image, index) => {
      const source = join(CONTENT_DIR, "media", image.replace("/media/", ""));
      const { data, info } = await sharp(source)
        .resize({ width: slot - 40, height: article.picture ? 540 : 430, fit: "inside" })
        .png()
        .toBuffer({ resolveWithObject: true });
      return { input: data, left: 40 + index * slot + Math.round((slot - info.width) / 2), top: Math.round((630 - info.height) / 2) };
    }),
  );
  await sharp(background).composite(layers).jpeg({ quality: 85 }).toFile(join(out, `news-${article.slug}.jpg`));
}

// Social pictures are an extra: a problem here must not stop the site from building.
try {
  const settings = JSON.parse(await readFile(join(CONTENT_DIR, "social.json"), "utf8"));
  const cards = cardList(content, settings);
  for (const card of cards) await writeFile(join(out, `social-${card.id}.jpg`), await renderCard(card));
  console.log(`Prepared ${cards.length} social pictures.`);
} catch (error) {
  console.warn(`Social pictures were not prepared: ${error.message}`);
}

// Ready-made social pictures, served unchanged from /media. Copied last, so they replace a generated card of the same name.
const ready = join(CONTENT_DIR, "social-pictures");
for (const file of await readdir(ready)) if (file.endsWith(".jpg")) await copyFile(join(ready, file), join(out, file));
