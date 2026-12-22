import { resolve } from "node:path";
import { loadEnv } from "vite";
import { writeCompareHtmlPage, writeExploreHtmlPage, writeProductHtmlPages } from "./prerender.js";

const env = {
  ...loadEnv("production", process.cwd(), ""),
  ...process.env,
};

const outDir = resolve(process.cwd(), "src/dist");
const result = await writeProductHtmlPages({
  outDir,
  env,
});

if (result.pages.length === 0) {
  console.log("Product HTML prerender wrote 0 pages.");
} else {
  console.log(`Product HTML prerender wrote ${result.pages.length} pages.`);
}

const explorePage = await writeExploreHtmlPage({ outDir });
console.log(`Explore HTML prerender wrote ${explorePage.outFile}.`);

const comparePage = await writeCompareHtmlPage({ outDir });
console.log(`Compare HTML prerender wrote ${comparePage.outFile}.`);
