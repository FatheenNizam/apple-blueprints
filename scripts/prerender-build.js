import { resolve } from "node:path";
import { writeCompareHtmlPage, writeDealsHtmlPage, writeBuyersGuideHtmlPage, writeExploreHtmlPage, writeNotFoundHtmlPage, writePrivacyHtmlPage, writeProductHtmlPages, writeTimelineHtmlPage } from "./prerender.js";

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

const notFoundPage = await writeNotFoundHtmlPage({ outDir });
console.log(`Not-found HTML prerender wrote ${notFoundPage.outFile}.`);
