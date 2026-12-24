// Product pictures are prepared in these sizes at build time (scripts/build-images.mjs).
export const IMAGE_HEIGHTS = [88, 180, 220, 300, 360, 720, 1080];
export const IMAGE_WIDTHS = [240, 360, 480];

// The address of one size of a picture, for example imageVariant(url, { h: 360 }).
export function imageVariant(url, { w, h }) {
  if (url.startsWith("/media/")) return url.replace(/\.\w+$/, h ? `-h${h}.webp` : `-w${w}.webp`);
  return `${url}?${w ? `w=${w}&fm=webp&q=80` : `fm=webp&h=${h}`}`;
}
