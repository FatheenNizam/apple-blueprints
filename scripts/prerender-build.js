import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { writeCompareHtmlPage, writeDealsHtmlPage, writeBuyersGuideHtmlPage, writeExploreHtmlPage, writeGuideHtmlPages, writeNotFoundHtmlPage, writePrivacyHtmlPage, writeProductHtmlPages, writeTimelineHtmlPage } from "./prerender.js";

const outDir = resolve(process.cwd(), "src/dist");
const result = await writeProductHtmlPages({
  outDir,
});

if (result.pages.length === 0) {
  console.log("Product HTML prerender wrote 0 pages.");
} else {
  console.log(`Product HTML prerender wrote ${result.pages.length} pages.`);
}

const timelinePage = await writeTimelineHtmlPage({ outDir });
console.log(`Timeline HTML prerender wrote ${timelinePage.outFile}.`);

const buyersGuidePage = await writeBuyersGuideHtmlPage({ outDir });
console.log(`Buyer's Guide HTML prerender wrote ${buyersGuidePage.outFile}.`);

const explorePage = await writeExploreHtmlPage({ outDir });
console.log(`Explore HTML prerender wrote ${explorePage.outFile}.`);

const comparePage = await writeCompareHtmlPage({ outDir });
console.log(`Compare HTML prerender wrote ${comparePage.outFile}.`);

const dealsPage = await writeDealsHtmlPage({ outDir });
console.log(`Deals HTML prerender wrote ${dealsPage.outFile}.`);

const privacyPage = await writePrivacyHtmlPage({ outDir });
console.log(`Privacy HTML prerender wrote ${privacyPage.outFile}.`);

const guidePages = await writeGuideHtmlPages({ outDir });
console.log(`Guide HTML prerender wrote ${guidePages.length} pages.`);

const notFoundPage = await writeNotFoundHtmlPage({ outDir });
console.log(`Not-found HTML prerender wrote ${notFoundPage.outFile}.`);

// Compare and the guides load their code on demand elsewhere, so ask for it up front on their own pages.
const assets = await readdir(resolve(outDir, "assets"));
async function preloadCode(pages, pattern, expected) {
  const files = assets.filter((name) => pattern.test(name));
  if (files.length !== expected) {
    throw new Error(`Expected ${expected} code files for ${pattern}, found: ${files.join(", ") || "none"}`);
  }
  const links = files.map((name) => `    <link rel="modulepreload" crossorigin href="/assets/${name}" />`).join("\n");
  for (const { outFile } of pages) {
    const html = await readFile(outFile, "utf8");
    await writeFile(outFile, html.replace("</head>", `${links}\n  </head>`), "utf8");
  }
}
await preloadCode([comparePage], /^(Compare|compareCatalog)-.*\.js$/, 2);
await preloadCode(guidePages, /^Guides-.*\.js$/, 1);
