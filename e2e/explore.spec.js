import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 1100 },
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

async function waitForExplore(page) {
  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  await expect(page.locator(".explore-category-tile").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test("explore hub lists categories, current models, upcoming products, and budget tiers", async ({ page }) => {
  await waitForExplore(page);
  await expect(page.getByText("Browse Apple products by category, budget, or what's coming next.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Browse by category" })).toBeVisible();
  await expect(page.locator(".explore-category-tile")).toHaveCount(9);
  await expect(page.getByRole("button", { name: /iPhone/ })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Available now" })).toBeVisible();
  await expect(page.locator("#explore-available .explore-product-card").first()).toBeVisible();
  const firstImage = page.locator("#explore-available img.explore-product-image").first();
  // Marked lazy in the page, then started early once it is near the screen (eagerImages.js).
  await expect(firstImage).toHaveAttribute("loading", "eager");
  await expect(firstImage).toHaveAttribute("decoding", "async");
  await expect(firstImage).toHaveAttribute("src", /-w\d+\.webp$/);
  await expect(firstImage).toHaveAttribute("srcset", /2x/);
  await expect(
    page
      .locator("#explore-available")
      .getByText(/From \$[0-9,]+/)
      .first(),
  ).toBeVisible();
  await expect(page.locator("#explore-available .verdict-pill").first()).toBeVisible();
  await expect(
    page.locator("#explore-available .product-availability-pills, #explore-available .product-availability-badge"),
  ).toHaveCount(0);
  const olderCard = page.locator('#explore-available a[href="/explore/product/iphone-16"]');
  await expect(olderCard.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
  await expect(olderCard.getByText("Available", { exact: true })).toHaveCount(0);
  await expect(olderCard.getByText("Older gen", { exact: true })).toHaveCount(0);
  await expect(olderCard.locator(".verdict-pill")).toContainText("Newer model out");
  const olderPriceBox = await olderCard.locator(".explore-product-price").boundingBox();
  const olderVerdictBox = await olderCard.locator(".verdict-pill").boundingBox();
  expect(olderVerdictBox.y - (olderPriceBox.y + olderPriceBox.height)).toBeLessThan(16);
  const latestCard = page.locator('#explore-available a[href="/explore/product/iphone-17"]');
  await expect(latestCard.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
  await expect(latestCard.getByText("Available", { exact: true })).toHaveCount(0);
  await expect(latestCard.getByText("Latest model", { exact: true })).toHaveCount(0);
  await expect(latestCard.locator(".verdict-pill")).toBeVisible();
  const latestPriceBox = await latestCard.locator(".explore-product-price").boundingBox();
  const latestVerdictBox = await latestCard.locator(".verdict-pill").boundingBox();
  expect(latestVerdictBox.y - (latestPriceBox.y + latestPriceBox.height)).toBeLessThan(16);
  const proCard = page.locator('#explore-available a[href="/explore/product/iphone-18-pro"]');
  await expect(proCard.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
  await expect(proCard.locator(".verdict-pill")).toBeVisible();
  for (const slug of ["macbook-pro-14-inch-m5-pro-m5-max", "macbook-pro-16-inch-m5-pro-m5-max"]) {
    const macbookCard = page.locator(`#explore-available a[href="/explore/product/${slug}"]`);
    await expect(macbookCard.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
    await expect(macbookCard.getByText("Available", { exact: true })).toHaveCount(0);
    await expect(macbookCard.getByText("Older gen", { exact: true })).toHaveCount(0);
    await expect(macbookCard.locator(".verdict-pill")).toContainText("Newer model out");
  }
  await expect(page.getByRole("heading", { name: "Coming soon" })).toBeVisible();
  await expect(
    page
      .locator(".explore-section", { hasText: "Coming soon" })
      .locator(".product-status-label", { hasText: "Rumored" })
      .first(),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Shop by budget" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Under $300" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "$300 to $699" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "$700 to $1,199" })).toBeVisible();
  await expect(page.getByRole("tab", { name: "$1,200 and up" })).toBeVisible();
  await expect(page.locator(".explore-quick-link", { hasText: "See every product by year" })).toBeVisible();
  await expect(page.locator(".explore-quick-link", { hasText: "Should I buy now or wait?" })).toBeVisible();
  await expect(page.locator("#product-search-input")).toHaveCount(0);
  await expect(page.locator(".navbar-links").getByRole("link", { name: "Compare" })).toBeVisible();
});

test("category tiles filter the lineup and All categories resets the page", async ({ page }) => {
  await waitForExplore(page);
  const iphoneTile = page.locator(".explore-category-tile", { hasText: "iPhone" });
  await iphoneTile.click();
  await expect(iphoneTile).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "All categories" })).toBeVisible();
  await expect(page.locator("#explore-available .explore-group-title")).toHaveCount(0);
  await expect(page.locator('#explore-available a[href="/explore/product/iphone-18-pro"]')).toBeVisible();
  await expect(page.locator("#explore-available .explore-product-card", { hasText: "Mac mini" })).toHaveCount(0);
  await expect(
    page.getByRole("tablist", { name: "Budget categories" }).getByRole("tab", { name: "iPhone" }),
  ).toHaveAttribute("aria-selected", "true");

  await page.getByRole("button", { name: "All categories" }).click();
  await expect(page.getByRole("button", { name: "All categories" })).toHaveCount(0);
  await expect(page.locator("#explore-available .explore-group-title").first()).toBeVisible();
  await expect(page.locator("#explore-available .explore-product-card", { hasText: "Mac mini" })).toBeVisible();
});

test("budget tiers and category selector narrow current models", async ({ page }) => {
  await waitForExplore(page);
  await page.getByRole("tab", { name: "Under $300" }).click();
  const budgetCards = page
    .locator("#explore .explore-section", { hasText: "Shop by budget" })
    .locator(".explore-product-card");
  await expect(budgetCards.first()).toBeVisible();
  await expect(budgetCards.filter({ hasText: "iPhone 18 Pro" })).toHaveCount(0);

  await page.getByRole("tab", { name: "$1,200 and up" }).click();
  await expect(budgetCards.filter({ hasText: "iPhone 18 Pro" })).toBeVisible();
  const budgetPro = budgetCards.filter({ hasText: "iPhone 18 Pro" }).first();
  await expect(budgetPro.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
  await expect(budgetPro.locator(".verdict-pill")).toBeVisible();

  await page.getByRole("tablist", { name: "Budget categories" }).getByRole("tab", { name: "Mac" }).click();
  await expect(budgetCards.filter({ hasText: "iPhone 18 Pro" })).toHaveCount(0);
  await expect(budgetCards.first()).toBeVisible();
});

test("clicking an explore product opens the modal over explore and restores scroll", async ({ page }) => {
  await waitForExplore(page);
  const productLink = page.locator('#explore-available a[href="/explore/product/iphone-18-pro"]');
  await productLink.scrollIntoViewIfNeeded();
  const exploreScroll = await page.evaluate(() => window.scrollY);
  await productLink.click();
  await expect(page).toHaveURL(/\/explore\/product\/iphone-18-pro$/);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(page.locator("#explore")).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://appleblueprints.com/product/iphone-18-pro",
  );

  const related = dialog.locator(".related-product-card").first();
  await related.click();
  await expect(page).toHaveURL(/\/explore\/product\//);
  await expect(page.getByRole("dialog")).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(exploreScroll);

  await productLink.click();
  await page.locator(".overlay").click({ position: { x: 8, y: 8 } });
  await expect(page).toHaveURL(/\/explore$/);
});

test("browse by category uses five columns on desktop and stays within the viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });
  await waitForExplore(page);
  const tiles = page.locator(".explore-category-tile");
  await expect(tiles).toHaveCount(9);
  const firstRowTops = await tiles.evaluateAll((nodes) =>
    nodes.slice(0, 5).map((node) => Math.round(node.getBoundingClientRect().top)),
  );
  expect(Math.max(...firstRowTops) - Math.min(...firstRowTops)).toBeLessThan(2);
  const sixthTop = await tiles.nth(5).evaluate((node) => Math.round(node.getBoundingClientRect().top));
  expect(sixthTop).toBeGreaterThan(firstRowTops[0] + 8);
  await expectNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await waitForExplore(page);
  const mobileTops = await tiles.evaluateAll((nodes) =>
    nodes.slice(0, 2).map((node) => Math.round(node.getBoundingClientRect().top)),
  );
  expect(Math.abs(mobileTops[0] - mobileTops[1])).toBeLessThan(2);
  const thirdTop = await tiles.nth(2).evaluate((node) => Math.round(node.getBoundingClientRect().top));
  expect(thirdTop).toBeGreaterThan(mobileTops[0] + 8);
  await expectNoHorizontalOverflow(page);
});

test("explore stays uncrowded at tablet width", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await waitForExplore(page);
  await page.getByRole("button", { name: "Menu" }).click();
  const menu = page.locator("#navbar-menu");
  await expect(menu.getByRole("link", { name: "Timeline" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Explore" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Compare" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Buyer's Guide" })).toBeVisible();
  await expect(menu.getByRole("link", { name: "Deals" })).toBeVisible();
  await page.getByRole("button", { name: "Menu" }).click();
  const tabletTiles = page.locator(".explore-category-tile");
  const tabletTops = await tabletTiles.evaluateAll((nodes) =>
    nodes.slice(0, 3).map((node) => Math.round(node.getBoundingClientRect().top)),
  );
  expect(Math.max(...tabletTops) - Math.min(...tabletTops)).toBeLessThan(2);
  const fourthTop = await tabletTiles.nth(3).evaluate((node) => Math.round(node.getBoundingClientRect().top));
  expect(fourthTop).toBeGreaterThan(tabletTops[0] + 8);
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page);
});

test("explore quick links open Timeline and Buyer's Guide", async ({ page }) => {
  await waitForExplore(page);
  await page.locator(".explore-quick-link", { hasText: "See every product by year" }).click();
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();

  await page.goto("/explore");
  await page.locator(".explore-quick-link", { hasText: "Should I buy now or wait?" }).click();
  await expect(page).toHaveURL(/\/buyers-guide$/);
  await expect(page.getByRole("heading", { name: "Buyer's Guide" })).toBeVisible();
});

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`explore ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("layout, overflow, WCAG AA, and screenshots", async ({ page }) => {
        await waitForExplore(page);
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        await page.screenshot({
          path: `${ARTIFACTS}/explore-${viewport.name}-${colorScheme}.png`,
        });

        const firstCategoryHeading = page.locator("#explore-available .explore-group-title").first();
        await firstCategoryHeading.scrollIntoViewIfNeeded();
        await expect(firstCategoryHeading).toBeVisible();
        await expect(page.locator("#explore-available .explore-group-title").nth(1)).toBeVisible();
        await page.waitForFunction(() =>
          [...document.querySelectorAll("#explore-available img.explore-product-image")]
            .slice(0, 4)
            .every((img) => img.complete && img.naturalWidth > 0),
        );
        await page.screenshot({
          path: `${ARTIFACTS}/explore-categories-${viewport.name}-${colorScheme}.png`,
        });

        const productLink = page.locator('#explore-available a[href="/explore/product/iphone-18-pro"]');
        await productLink.scrollIntoViewIfNeeded();
        await productLink.click();
        await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
        await expect(page.getByRole("dialog").locator(".product-availability-badge")).toHaveCount(2);
        await expect(page.getByRole("dialog").locator(".product-availability-badge").nth(0)).toContainText("Available");
        await expect(page.getByRole("dialog").locator(".product-availability-badge").nth(1)).toContainText(
          "Latest model",
        );
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        if (viewport.name === "desktop" && colorScheme === "light") {
          await page.screenshot({
            path: `${ARTIFACTS}/explore-modal-desktop-light.png`,
          });
        }
      });
    });
  }
}
