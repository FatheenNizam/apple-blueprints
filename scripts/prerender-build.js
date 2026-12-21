import { resolve } from "node:path";
import { loadEnv } from "vite";
import { writeProductHtmlPages } from "./prerender.js";

const env = {
  ...loadEnv("production", process.cwd(), ""),
  ...process.env,
};

const result = await writeProductHtmlPages({
  outDir: resolve(process.cwd(), "src/dist"),
  env,
});

if (result.pages.length === 0) {
  console.log("Product HTML prerender wrote 0 pages.");
} else {
  console.log(`Product HTML prerender wrote ${result.pages.length} pages.`);
}
