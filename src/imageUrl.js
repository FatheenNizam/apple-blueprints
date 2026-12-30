// Product pictures are prepared in these sizes at build time (scripts/build-images.mjs).
export const IMAGE_HEIGHTS = [88, 180, 220, 300, 360, 720, 1080];
export const IMAGE_WIDTHS = [240, 360, 480];
// The small product tiles on Home and Deals: pictures fit inside this box, at one, two and three times the size.
export const TILE_BOX = { width: 250, height: 120 };
export const TILE_DENSITIES = [1, 2, 3];

// The address of one size of a picture, for example imageVariant(url, { h: 360 }).
export function imageVariant(url, { w, h }) {
  if (url.startsWith("/media/")) return url.replace(/\.\w+$/, h ? `-h${h}.webp` : `-w${w}.webp`);
  return `${url}?${w ? `w=${w}&fm=webp&q=80` : `fm=webp&h=${h}`}`;
}

// The file name of an article's share and feed picture.
export const shareFile = ({ slug, pictureVersion }) => `news-${slug}${pictureVersion ? `-${pictureVersion}` : ""}.jpg`;

export function getTileImage(url) {
  if (!url.startsWith("/media/")) return { src: imageVariant(url, { h: TILE_BOX.height * 2 }) };
  const sizes = TILE_DENSITIES.map((density) => url.replace(/\.\w+$/, `-tile${density}.webp`));
  return { src: sizes[1], srcSet: sizes.map((size, i) => `${size} ${TILE_DENSITIES[i]}x`).join(", ") };
}
