// Gets the pictures beside the open product ready, so stepping to them in the pop-up shows them at once.
import { imageVariant } from "./imageUrl.js";

const LIMIT = 8;
const held = new Map();

// The pop-up picture box is 168px tall, so these cover 1x, 2x and 3x screens.
export function getPopupImage(url) {
  const [small, medium, large] = [180, 360, 720].map((h) => imageVariant(url, { h }));
  return { src: medium, srcSet: `${small} 1x, ${medium} 2x, ${large} 3x` };
}

export function isPopupImageReady(url) {
  const image = held.get(url);
  return Boolean(image?.complete && image.naturalWidth > 0);
}

// Stops downloads for pictures the reader has already moved away from.
export function keepOnlyPopupImages(urls) {
  for (const [url, image] of held) {
    if (!urls.includes(url) && !image.complete) {
      image.removeAttribute("srcset");
      image.removeAttribute("src");
      held.delete(url);
    }
  }
}

export function preloadPopupImages(urls) {
  if (globalThis.navigator?.connection?.saveData) {
    return;
  }

  for (const url of urls.filter(Boolean)) {
    let image = held.get(url);
    if (!image) {
      const { src, srcSet } = getPopupImage(url);
      image = new Image();
      image.fetchPriority = "low";
      image.srcset = srcSet;
      image.src = src;
      image.decode?.().catch(() => {});
    } else if (image.complete && !image.naturalWidth) {
      // It failed earlier, so ask again.
      image.src = getPopupImage(url).src;
    }
    held.delete(url);
    held.set(url, image);
  }

  while (held.size > LIMIT) {
    held.delete(held.keys().next().value);
  }
}
