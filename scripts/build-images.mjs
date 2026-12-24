// Prepares the product pictures from content/media into public/media (not committed).
import { copyFile, mkdir, stat } from "node:fs/promises";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { IMAGE_HEIGHTS, IMAGE_WIDTHS } from "../src/imageUrl.js";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";

const out = resolve(dirname(fileURLToPath(import.meta.url)), "..", "public/media");
// Resized copies are kept in node_modules/.cache, which the host reuses between builds.
const cache = resolve(dirname(fileURLToPath(import.meta.url)), "..", "node_modules/.cache/media");
await mkdir(out, { recursive: true });
await mkdir(cache, { recursive: true });
const { assets } = loadContent();
const exists = (file) => stat(file).then(() => true, () => false);

async function prepare({ file }) {
  const source = join(CONTENT_DIR, "media", file);
  await copyFile(source, join(out, file));
  const base = file.replace(/\.\w+$/, "");
  const sizes = [
    ...IMAGE_HEIGHTS.map((height) => [`${base}-h${height}.webp`, { height }]),
    ...IMAGE_WIDTHS.map((width) => [`${base}-w${width}.webp`, { width }]),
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
