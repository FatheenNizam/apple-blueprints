import { test } from "node:test";
import assert from "node:assert/strict";
import { getPopupImage, isPopupImageReady, keepOnlyPopupImages, preloadPopupImages } from "../src/popupImages.js";

const made = [];
globalThis.Image = class {
  constructor() {
    this.complete = false;
    this.naturalWidth = 0;
    made.push(this);
  }
  removeAttribute(name) {
    this[name] = "";
  }
  load() {
    this.complete = true;
    this.naturalWidth = 100;
  }
};

test("the pop-up asks for pictures no bigger than its box needs", () => {
  assert.deepEqual(getPopupImage("/media/a.png"), {
    src: "/media/a-h360.webp",
    srcSet: "/media/a-h180.webp 1x, /media/a-h360.webp 2x, /media/a-h720.webp 3x",
  });
});

test("neighbours are fetched once, at low priority, and reused", () => {
  made.length = 0;
  preloadPopupImages(["/media/b.png", "/media/c.png", ""]);
  preloadPopupImages(["/media/b.png"]);
  assert.equal(made.length, 2);
  assert.equal(made[0].fetchPriority, "low");
  assert.equal(isPopupImageReady("/media/b.png"), false);
  made[0].load();
  assert.equal(isPopupImageReady("/media/b.png"), true);
});

test("moving on stops unfinished downloads that are no longer beside the open product", () => {
  made.length = 0;
  preloadPopupImages(["/media/d.png", "/media/e.png"]);
  keepOnlyPopupImages(["/media/e.png"]);
  assert.equal(made[0].src, "");
  assert.notEqual(made[1].src, "");
  assert.equal(isPopupImageReady("/media/b.png"), true, "finished pictures stay ready");
});

test("only a few pictures are held, so the catalogue is never collected", () => {
  for (let i = 0; i < 20; i++) preloadPopupImages([`/media/n${i}.png`]);
  made.forEach((image) => image.load());
  const ready = Array.from({ length: 20 }, (_, i) => isPopupImageReady(`/media/n${i}.png`)).filter(Boolean);
  assert.equal(ready.length, 8);
});
