import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig } from "vite";
import { hoverOnly } from "./scripts/postcss-hover-only.js";
import { writeSitemap } from "./scripts/sitemap.js";
import { pickCardDeals } from "./src/cardDeals.js";

// Local version of the /deal-photos rule in public/_redirects.
const proxy = {
  "/deal-photos": {
    target: "https://store.storeimages.cdn-apple.com",
    changeOrigin: true,
    rewrite: (path) => path.replace("/deal-photos", "/1/as-images.apple.com/is"),
  },
};

export default defineConfig(() => {
  const { deals } = JSON.parse(readFileSync(resolve(process.cwd(), "src/data/deals.json"), "utf8"));
  return {
    server: { proxy },
    preview: { proxy },
    define: { __CARD_DEALS__: JSON.stringify(pickCardDeals(deals)) },
    root: "src",
    css: { postcss: { plugins: [hoverOnly()] } },
    publicDir: resolve(process.cwd(), "public"),
    plugins: [
      {
        name: "apple-blueprints-sitemap",
        async closeBundle() {
          await writeSitemap({
            outFile: resolve(process.cwd(), "src/dist/sitemap.xml"),
          });
        },
      },
    ],
    build: {
      outDir: resolve(process.cwd(), "src/dist"),
      emptyOutDir: true,
    },
  };
});
