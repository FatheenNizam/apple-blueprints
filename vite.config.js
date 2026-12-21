import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import { writeSitemap } from "./scripts/sitemap.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    root: "src",
    publicDir: resolve(process.cwd(), "public"),
    plugins: [
      {
        name: "apple-blueprints-sitemap",
        async closeBundle() {
          await writeSitemap({
            outFile: resolve(process.cwd(), "src/dist/sitemap.xml"),
            env,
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
