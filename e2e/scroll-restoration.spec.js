import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", width: 1440, height: 900 },
  { name: "mobile", width: 390, height: 844 },
];

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

async function waitForCatalog(page, heading) {
  await expect(page.getByRole("heading", { name: heading })).toBeVisible();
}

async function scrollNearTop(locator) {
  await locator.evaluate((node) =>
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 140, behavior: "instant" }),
  );
}

async function scrollToBottom(page) {
  await page.evaluate(() => {
    const root = document.scrollingElement || document.documentElement;
    window.scrollTo(0, root.scrollHeight);
  });
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  return page.evaluate(() => window.scrollY);
}

async function expectScrollTop(page) {
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBe(0);
}

async function clickWithoutScrolling(locator) {
  await locator.evaluate((element) => element.click());
}

async function openNavLink(page, name, viewportName) {
  if (viewportName === "mobile") {
    await clickWithoutScrolling(page.getByRole("button", { name: "Menu" }));
    await clickWithoutScrolling(page.locator("#navbar-menu").getByRole("link", { name }));
    return;
  }

  await clickWithoutScrolling(page.locator(".navbar-links").getByRole("link", { name }));
}

for (const viewport of viewports) {
  test.describe(`scroll restoration ${viewport.name}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
    });

    test("explore quick links land at the top of Timeline and Buyer's Guide", async ({ page }) => {
      await page.goto("/explore");
      await waitForCatalog(page, "Explore");
      await page.locator(".explore-quick-link", { hasText: "Timeline" }).scrollIntoViewIfNeeded();
      await scrollToBottom(page);
      await clickWithoutScrolling(page.locator(".explore-quick-link", { hasText: "Timeline" }));
      await expect(page).toHaveURL(/\/timeline$/);
      await waitForCatalog(page, "Timeline");
      await expectScrollTop(page);

      await page.goto("/explore");
      await waitForCatalog(page, "Explore");
      await page.locator(".explore-quick-link", { hasText: "Buyer's Guide" }).scrollIntoViewIfNeeded();
      await scrollToBottom(page);
      await clickWithoutScrolling(page.locator(".explore-quick-link", { hasText: "Buyer's Guide" }));
      await expect(page).toHaveURL(/\/buyers-guide$/);
      await waitForCatalog(page, "Buyer's Guide");
      await expectScrollTop(page);
      await expectNoAxeViolations(page);
    });

    test("timeline navigations to Buyer's Guide and Explore land at the top", async ({ page }) => {
      await page.goto("/timeline");
      await waitForCatalog(page, "Timeline");
      await scrollToBottom(page);
      await openNavLink(page, "Buyer's Guide", viewport.name);
      await expect(page).toHaveURL(/\/buyers-guide$/);
      await waitForCatalog(page, "Buyer's Guide");
      await expectScrollTop(page);

      await page.goto("/timeline");
      await waitForCatalog(page, "Timeline");
      await scrollToBottom(page);
      await openNavLink(page, "Explore", viewport.name);
      await expect(page).toHaveURL(/\/explore$/);
      await waitForCatalog(page, "Explore");
      await expectScrollTop(page);
      await expectNoAxeViolations(page);
    });

    test("opening and closing a product modal preserves the underlying page scroll", async ({ page }) => {
      await page.goto("/explore");
      await waitForCatalog(page, "Explore");
      const exploreProduct = page.locator('#explore-available a[href="/explore/product/iphone-18-pro"]');
      // Tall screens show the card without scrolling, so scroll it up to just under the header.
      await scrollNearTop(exploreProduct);
      const exploreScroll = await page.evaluate(() => window.scrollY);
      expect(exploreScroll).toBeGreaterThan(0);
      await exploreProduct.click();
      await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(exploreScroll);
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/explore$/);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(exploreScroll);

      await page.goto("/timeline");
      await waitForCatalog(page, "Timeline");
      const timelineProduct = page.locator('a[href="/product/iphone-16"]');
      await scrollNearTop(timelineProduct);
      const timelineScroll = await page.evaluate(() => window.scrollY);
      expect(timelineScroll).toBeGreaterThan(0);
      await timelineProduct.click();
      await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 16" })).toBeVisible();
      expect(await page.evaluate(() => window.scrollY)).toBe(timelineScroll);
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/timeline$/);
      await expect(page.getByRole("dialog")).toHaveCount(0);
      expect(await page.evaluate(() => window.scrollY)).toBe(timelineScroll);
      await expectNoAxeViolations(page);
    });

    test("hash links scroll to the matching section", async ({ page }) => {
      await page.goto("/buyers-guide#mac");
      await expect(page).toHaveURL(/\/buyers-guide#mac$/);
      await waitForCatalog(page, "Buyer's Guide");
      const macSection = page.locator("#mac");
      await expect(macSection).toBeVisible();
      await expect(page.locator(".catalog-skeleton")).toHaveCount(0);
      await expect
        .poll(async () => macSection.evaluate((node) => Math.abs(node.getBoundingClientRect().top)))
        .toBeLessThan(160);
      await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);

      await page.goto("/buyers-guide");
      await waitForCatalog(page, "Buyer's Guide");
      await scrollToBottom(page);
      await clickWithoutScrolling(page.locator("#site-title"));
      await expect(page).toHaveURL(/:\d+\/$/);
      await expect(page.getByRole("heading", { level: 1, name: "Buy it now, or wait?" })).toBeVisible();
      await expectScrollTop(page);

      await page.goto("/explore");
      await waitForCatalog(page, "Explore");
      await scrollToBottom(page);
      await page.goto("/buyers-guide#missing-section");
      await waitForCatalog(page, "Buyer's Guide");
      await expect(page.locator(".catalog-skeleton")).toHaveCount(0);
      await expectScrollTop(page);
    });
  });
}

for (const [path, viewport] of [["/", { width: 390, height: 844 }], ["/explore", { width: 1440, height: 780 }]]) {
  test(`closing a popup keeps the scroll position when the card is cut off on ${path}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto(path);
    await page.locator('a[href*="/product/"]').first().waitFor();
    await page.waitForLoadState("networkidle");
    // The lowest product link whose top is on screen but whose card runs past the bottom edge.
    const point = await page.evaluate(() => {
      const box = [...document.querySelectorAll('a[href*="/product/"]')]
        .map((link) => link.getBoundingClientRect())
        .filter((r) => r.width && r.top > 60 && r.top < innerHeight - 6 && r.left >= 0 && r.left < innerWidth - 20)
        .at(-1);
      return [box.left + Math.min(box.width / 2, 30), Math.min(box.top + box.height / 2, innerHeight - 4)];
    });
    await page.mouse.click(...point);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
  });
}
