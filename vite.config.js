import { resolve } from "node:path";
import { defineConfig } from "vite";
import { hoverOnly } from "./scripts/postcss-hover-only.js";
import { writeSitemap } from "./scripts/sitemap.js";

export default defineConfig(() => {
  return {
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
