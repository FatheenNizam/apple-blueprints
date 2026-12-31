import { readdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { writeFeed } from "./feed.mjs";
import { writePageContent } from "./prerender-content.js";
import { writeCompareHtmlPage, writeDealsHtmlPage, writeBuyersGuideHtmlPage, writeExploreHtmlPage, writeHowWeDecideHtmlPage, writeNewsHtmlPages, writeNotFoundHtmlPage, writePrivacyHtmlPage, writeProductHtmlPages, writeTimelineHtmlPage } from "./prerender.js";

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

const howWeDecidePage = await writeHowWeDecideHtmlPage({ outDir });
console.log(`How-we-decide HTML prerender wrote ${howWeDecidePage.outFile}.`);

const newsPages = await writeNewsHtmlPages({ outDir });
console.log(`News HTML prerender wrote ${newsPages.length} pages.`);

const feed = await writeFeed({ outDir });
console.log(`News feed wrote ${feed.count} items.`);

const notFoundPage = await writeNotFoundHtmlPage({ outDir });
console.log(`Not-found HTML prerender wrote ${notFoundPage.outFile}.`);

const content = await writePageContent({ outDir });
console.log(`Page text written into ${content.count} pages.`);

// The Compare page's code is loaded on demand elsewhere, so ask for it up front on the page itself.
const compareFiles = (await readdir(resolve(outDir, "assets"))).filter((name) => /^(Compare|compareCatalog)-.*\.js$/.test(name));
if (compareFiles.length !== 2) {
  throw new Error(`Expected two Compare code files, found: ${compareFiles.join(", ") || "none"}`);
}
const links = compareFiles.map((name) => `    <link rel="modulepreload" crossorigin href="/assets/${name}" />`).join("\n");
const compareHtml = await readFile(comparePage.outFile, "utf8");
await writeFile(comparePage.outFile, compareHtml.replace("</head>", `${links}\n  </head>`), "utf8");
