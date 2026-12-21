import { resolve } from "node:path";
import { defineConfig, loadEnv } from "vite";
import { writeSitemap } from "./scripts/sitemap.js";
import { writeProductHtmlPages } from "./scripts/prerender.js";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
    root: "src",
    publicDir: resolve(process.cwd(), "public"),
    plugins: [
      {
        name: "apple-blueprints-sitemap",
        async closeBundle() {
          const outDir = resolve(process.cwd(), "src/dist");
          await writeSitemap({
            outFile: resolve(outDir, "sitemap.xml"),
            env,
          });
          await writeProductHtmlPages({
            outDir,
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
