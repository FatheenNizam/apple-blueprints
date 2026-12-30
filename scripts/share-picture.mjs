// Draws the picture used when a News article is shared and in the News feed.
import sharp from "sharp";

export const SHARE_SIZE = { width: 1200, height: 630 };
// A lone product fills this much of the picture's height, so it reads clearly in a small card.
const SOLO_HEIGHT = Math.round(SHARE_SIZE.height * 0.8);
const SOLO_WIDTH = 1040;

export const shareBackground = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
    <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#dcebff"/><stop offset="1" stop-color="#efe2fb"/>
    </linearGradient></defs>
    <rect width="1200" height="630" fill="url(#g)"/>
  </svg>`,
);

// A soft shadow where the product meets the ground. The product itself is not changed.
function contactShadow({ width, bottom }) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630">
      <defs><filter id="b" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="10"/></filter></defs>
      <ellipse cx="600" cy="${bottom - 4}" rx="${Math.round(width * 0.42)}" ry="13" fill="#2c2c5a" opacity="0.3" filter="url(#b)"/>
    </svg>`,
  );
}

async function soloLayers(source, shadow) {
  // Transparent space around the product would make it look smaller than asked for.
  const subject = await sharp(source).trim().toBuffer();
  const { data, info } = await sharp(subject)
    .resize({ width: SOLO_WIDTH, height: SOLO_HEIGHT, fit: "inside" })
    .png()
    .toBuffer({ resolveWithObject: true });
  const left = Math.round((SHARE_SIZE.width - info.width) / 2);
  const top = Math.round((SHARE_SIZE.height - info.height) / 2);
  const product = { input: data, left, top };
  return shadow ? [{ input: contactShadow({ width: info.width, bottom: top + info.height }), left: 0, top: 0 }, product] : [product];
}

// sources: the picture files to show. own: the article has its own picture. shadow: off only for measuring in tests.
export async function sharePicture(sources, { own = false, shadow = true } = {}) {
  let layers;
  if (!own && sources.length === 1) layers = await soloLayers(sources[0], shadow);
  else {
    const slot = Math.floor(1120 / sources.length);
    layers = await Promise.all(
      sources.map(async (source, index) => {
        const { data, info } = await sharp(source)
          .resize({ width: slot - 40, height: own ? 540 : 430, fit: "inside" })
          .png()
          .toBuffer({ resolveWithObject: true });
        return { input: data, left: 40 + index * slot + Math.round((slot - info.width) / 2), top: Math.round((630 - info.height) / 2) };
      }),
    );
  }
  return sharp(shareBackground).composite(layers).jpeg({ quality: 85 }).toBuffer();
}
