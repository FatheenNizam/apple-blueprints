// Article pictures: they load, are not blank, and a lone product is large and centred.
// This backs up looking at the pictures before release; it does not replace it.
import assert from "node:assert/strict";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { newsFromContent } from "../scripts/build-news.mjs";
import { CONTENT_DIR, loadContent } from "../scripts/content-store.mjs";
import { SHARE_SIZE, shareBackground, sharePicture } from "../scripts/share-picture.mjs";

const fileOf = (image) => join(CONTENT_DIR, "media", image.replace("/media/", ""));
const pixels = (input) => sharp(input).removeAlpha().raw().toBuffer();

// The box around everything that differs from the plain background.
async function subjectBox(picture) {
  const [shown, plain] = await Promise.all([pixels(picture), pixels(shareBackground)]);
  let left = SHARE_SIZE.width, top = SHARE_SIZE.height, right = -1, bottom = -1;
  for (let i = 0; i < shown.length; i += 3) {
    if (Math.max(...[0, 1, 2].map((c) => Math.abs(shown[i + c] - plain[i + c]))) < 6) continue;
    const x = (i / 3) % SHARE_SIZE.width;
    const y = Math.floor(i / 3 / SHARE_SIZE.width);
    left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
  }
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

const articles = newsFromContent(loadContent());

test("every article picture opens and is not blank", async () => {
  for (const article of articles) {
    const images = [article.picture, ...article.products.map((product) => product.image)].filter(Boolean);
    for (const image of images) {
      const { channels } = await sharp(fileOf(image)).stats();
      assert.ok(channels.some((channel) => channel.stdev > 2), `${article.slug}: ${image} looks blank`);
    }
  }
});

test("a lone product is large and centred in the share picture", async () => {
  const solo = articles.filter((a) => !a.picture && a.products.filter((p) => p.image).length === 1);
  assert.ok(solo.length > 0);
  for (const article of solo) {
    const source = fileOf(article.products.find((p) => p.image).image);
    const box = await subjectBox(await sharePicture([source], { shadow: false }));
    const tall = box.height / SHARE_SIZE.height;
    const wide = box.width / SHARE_SIZE.width;
    // A wide product is limited by the picture's width instead.
    assert.ok((tall >= 0.75 && tall <= 0.85) || (wide >= 0.8 && wide <= 0.9), `${article.slug}: ${tall} tall, ${wide} wide`);
    assert.ok(Math.abs(box.left + box.width / 2 - SHARE_SIZE.width / 2) <= 12, `${article.slug}: off centre sideways`);
    assert.ok(Math.abs(box.top + box.height / 2 - SHARE_SIZE.height / 2) <= 19, `${article.slug}: off centre vertically`);
  }
});
