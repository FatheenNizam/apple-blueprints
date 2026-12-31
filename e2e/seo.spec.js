import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

async function readMeta(page, selector) {
  return page.locator(selector).getAttribute("content");
}

test("timeline and buyers guide expose unique titles, descriptions, and canonicals", async ({ page }) => {
  await page.goto("/timeline");
  await expect(page).toHaveTitle("Apple Product Timeline | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://appleblueprints.com/timeline");
  expect(await readMeta(page, 'meta[name="description"]')).toBe(
    "Track rumored, announced, and released Apple products by year.",
  );
  expect(await readMeta(page, 'meta[property="og:url"]')).toBe("https://appleblueprints.com/timeline");
  expect(await readMeta(page, 'meta[property="og:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");

  await page.goto("/buyers-guide");
  await expect(page).toHaveTitle("Buyer's Guide: Which Apple Products to Buy or Wait On | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://appleblueprints.com/buyers-guide",
  );
  expect(await readMeta(page, 'meta[name="description"]')).toBe(
    "See what's good to buy today and what's worth waiting for.",
  );
  expect(await readMeta(page, 'meta[property="og:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");

  await page.goto("/explore");
  await expect(page).toHaveTitle("Explore Apple Products | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://appleblueprints.com/explore");
  expect(await readMeta(page, 'meta[name="description"]')).toBe(
    "Browse Apple products by category, budget, or what's coming next.",
  );
  expect(await readMeta(page, 'meta[property="og:url"]')).toBe("https://appleblueprints.com/explore");
  expect(await readMeta(page, 'meta[property="og:type"]')).toBe("website");
  expect(await readMeta(page, 'meta[property="og:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");

  await page.goto("/compare");
  await expect(page).toHaveTitle("Compare Apple Products | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://appleblueprints.com/compare");
  expect(await readMeta(page, 'meta[name="description"]')).toBe(
    "Compare Apple products side by side across specs, deals, and Buyer's Guide timing.",
  );
  expect(await readMeta(page, 'meta[property="og:url"]')).toBe("https://appleblueprints.com/compare");
  expect(await readMeta(page, 'meta[property="og:type"]')).toBe("website");
  expect(await readMeta(page, 'meta[property="og:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");

  await page.goto("/deals");
  await expect(page).toHaveTitle("Apple Deals | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://appleblueprints.com/deals");
  expect(await readMeta(page, 'meta[name="description"]')).toBe(
    "See verified Apple deals with current prices, original prices, and plain-language buying guidance.",
  );
  expect(await readMeta(page, 'meta[property="og:url"]')).toBe("https://appleblueprints.com/deals");
  expect(await readMeta(page, 'meta[property="og:type"]')).toBe("website");
  expect(await readMeta(page, 'meta[property="og:image"]')).toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");
});

test("archived MagSafe charger slug redirects to the published product", async ({ page }) => {
  await page.goto("/product/magsafe-charger-25w-qi2");
  await expect(page).toHaveURL(/\/product\/magsafe-charger-25w$/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "MagSafe Charger (25W)" })).toBeVisible();
  await expect(page).toHaveTitle("MagSafe Charger (25W): Release Date, Price, and Features | Apple Blueprints");

  await page.goto("/buyers-guide/product/magsafe-charger-25w-qi2");
  await expect(page).toHaveURL(/\/buyers-guide\/product\/magsafe-charger-25w$/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "MagSafe Charger (25W)" })).toBeVisible();
});

test("unknown product slugs show the themed not found page after catalog load", async ({ page }) => {
  await page.goto("/product/does-not-exist-slug");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("Loading product..")).toHaveCount(0);
  await expect(page).toHaveTitle("Page not found | Apple Blueprints");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,follow");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.goto("/buyers-guide/product/does-not-exist-slug");
  await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
  await expect(page.getByText("Loading product..")).toHaveCount(0);
  await expect(page).toHaveTitle("Page not found | Apple Blueprints");
});

test("product routes update the document title after catalog data loads", async ({ page }) => {
  await page.goto("/product/mac-mini-m6-m5-pro");
  await expect(page.getByRole("dialog").getByRole("heading", { name: "Mac mini (M6 / M5 Pro)" })).toBeVisible();
  await expect(page).toHaveTitle("Mac mini (M6 / M5 Pro): Release Date, Price, and Features | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://appleblueprints.com/product/mac-mini-m6-m5-pro",
  );
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "index,follow,max-image-preview:large");

  await page.goto("/buyers-guide/product/iphone-18-pro");
  await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(page).toHaveTitle("iPhone 18 Pro: Release Date, Price, and Features | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://appleblueprints.com/product/iphone-18-pro",
  );

  await page.goto("/explore/product/iphone-18-pro");
  await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(page).toHaveTitle("iPhone 18 Pro: Release Date, Price, and Features | Apple Blueprints");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://appleblueprints.com/product/iphone-18-pro",
  );
  const productOgImage = await readMeta(page, 'meta[property="og:image"]');
  expect(productOgImage).toBeTruthy();
  expect(productOgImage).not.toBe("https://appleblueprints.com/og-image.png");
  expect(await readMeta(page, 'meta[name="twitter:card"]')).toBe("summary_large_image");
});

test("catalog loading skeleton reserves space before product data arrives", async ({ page }) => {
  // Hold the data back until the loading state has been checked, however slow the machine is.
  let releaseData;
  const held = new Promise((resolve) => (releaseData = resolve));
  await page.route("**/catalog-data.json", async (route) => {
    await held;
    await route.continue();
  });

  await page.goto("/timeline");
  const skeleton = page.locator(".catalog-skeleton");
  await expect(skeleton).toBeVisible();
  const mainBox = await page.locator("#main-content").boundingBox();
  const footerBox = await page.locator("#footer").boundingBox();
  expect(mainBox.height).toBeGreaterThan(280);
  expect(footerBox.y).toBeGreaterThan(mainBox.y + 200);
  await expect(page.locator("#product-timeline")).toHaveCount(0);
  releaseData();
  await page.locator("#product-timeline").waitFor();
  await expect(skeleton).toHaveCount(0);
});

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`404 ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("styled not found page, overflow, and WCAG AA", async ({ page }) => {
        await page.goto("/this-page-does-not-exist");
        await expect(page).toHaveTitle("Page not found | Apple Blueprints");
        await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex,follow");
        await expect(page.getByRole("heading", { name: "Page not found" })).toBeVisible();
        await expect(page.getByRole("link", { name: "Back to home" })).toBeVisible();
        await expect(page.locator("#navbar")).toBeVisible();
        await expect(page.locator("#footer")).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        await page.getByRole("link", { name: "Back to home" }).click();
        await expect(page).toHaveURL(/\/$/);
      });
    });
  }
}

test("catalog pages never request the Contentful CDA", async ({ page }) => {
  const contentfulRequests = [];
  page.on("request", (request) => {
    if (request.url().includes("cdn.contentful.com")) {
      contentfulRequests.push(request.url());
    }
  });

  for (const path of ["/", "/timeline/", "/buyers-guide/", "/explore/", "/compare/", "/deals/", "/product/iphone-17/"]) {
    await page.goto(path);
    await page.locator("#navbar").waitFor();
    await page.locator("#footer").waitFor();
  }

  await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 17" })).toBeVisible();
  expect(contentfulRequests).toEqual([]);
});

test("production build emits robots.txt, sitemap.xml, favicon, and manifest", async () => {
  const dist = resolve("src/dist");
  test.skip(!existsSync(resolve(dist, "index.html")), "Run npm run build before this dist assertion");

  const robots = readFileSync(resolve(dist, "robots.txt"), "utf8");
  const sitemap = readFileSync(resolve(dist, "sitemap.xml"), "utf8");
  const manifest = JSON.parse(readFileSync(resolve(dist, "site.webmanifest"), "utf8"));
  expect(robots).toContain("Sitemap: https://appleblueprints.com/sitemap.xml");
  expect(sitemap).toContain("https://appleblueprints.com/");
  expect(sitemap).toContain("https://appleblueprints.com/buyers-guide");
  expect(sitemap).toContain("https://appleblueprints.com/explore");
  expect(sitemap).toContain("https://appleblueprints.com/compare");
  expect(sitemap).toContain("https://appleblueprints.com/deals");
  if (existsSync(resolve(dist, "explore.html"))) {
    const exploreHtml = readFileSync(resolve(dist, "explore.html"), "utf8");
    expect(exploreHtml).toContain("Explore Apple Products | Apple Blueprints");
    expect(exploreHtml).toContain('rel="canonical" href="https://appleblueprints.com/explore"');
    expect(exploreHtml).toContain("CollectionPage");
  }
  if (existsSync(resolve(dist, "compare.html"))) {
    const compareHtml = readFileSync(resolve(dist, "compare.html"), "utf8");
    expect(compareHtml).toContain("Compare Apple Products | Apple Blueprints");
    expect(compareHtml).toContain('rel="canonical" href="https://appleblueprints.com/compare"');
  }
  if (existsSync(resolve(dist, "product/iphone-18-pro.html"))) {
    const productHtml = readFileSync(resolve(dist, "product/iphone-18-pro.html"), "utf8");
    expect(productHtml).toContain("iPhone 18 Pro: Release Date, Price, and Features | Apple Blueprints");
    expect(productHtml).toContain('rel="canonical" href="https://appleblueprints.com/product/iphone-18-pro"');
  }
  expect(manifest.name).toBe("Apple Blueprints");
  expect(manifest.icons.map((icon) => icon.src)).toEqual([
    "/icons/android-chrome-192x192.png",
    "/icons/android-chrome-512x512.png",
    "/icons/icon-192.png",
    "/icons/icon-512.png",
  ]);
  expect(existsSync(resolve(dist, "favicon.ico"))).toBeTruthy();
  expect(existsSync(resolve(dist, "icons/android-chrome-192x192.png"))).toBeTruthy();
  expect(existsSync(resolve(dist, "icons/icon-192.png"))).toBeTruthy();
  expect(existsSync(resolve(dist, "icons/icon-512.png"))).toBeTruthy();
  expect(existsSync(resolve(dist, "og-image.png"))).toBeTruthy();
  expect(existsSync(resolve(dist, "brand-mark.png"))).toBeTruthy();
  expect(readFileSync(resolve(dist, "_redirects"), "utf8")).toContain(
    "/product/magsafe-charger-25w-qi2  /product/magsafe-charger-25w  301",
  );
});
