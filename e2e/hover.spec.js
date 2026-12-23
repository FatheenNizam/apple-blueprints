import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

async function backgroundAlpha(locator) {
  return locator.evaluate((node) => {
    const color = getComputedStyle(node).backgroundColor;
    const match = color.match(/rgba?\(([^)]+)\)/);
    if (!match) {
      return color.startsWith("color(") && color.includes("/") ? Number.parseFloat(color.split("/")[1]) : 1;
    }
    const parts = match[1].split(",").map((part) => part.trim());
    return parts.length === 4 ? Number.parseFloat(parts[3]) : 1;
  });
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

for (const colorScheme of ["light", "dark"]) {
  test(`desktop ${colorScheme} hover keeps card surfaces opaque and subtle`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 1440, height: 1100 });

    await page.goto("/explore");
    await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
    await expect(page.locator(".explore-category-tile").first()).toBeVisible();

    const category = page.locator(".explore-category-tile", { hasText: "iPhone" });
    await category.hover();
    expect(await backgroundAlpha(category)).toBeGreaterThan(0.95);
    await category.screenshot({ path: `${ARTIFACTS}/hover-explore-category-${colorScheme}.png` });

    const product = page.locator("#explore-available .explore-product-card").first();
    await product.hover();
    expect(await backgroundAlpha(product)).toBeGreaterThan(0.95);
    await product.screenshot({ path: `${ARTIFACTS}/hover-explore-product-${colorScheme}.png` });

    const budget = page.getByRole("tab", { name: "$300 to $699" });
    await budget.hover();
    expect(await backgroundAlpha(budget)).toBeGreaterThan(0.95);

    const quickLink = page.locator(".explore-quick-link").first();
    await quickLink.scrollIntoViewIfNeeded();
    await quickLink.hover();
    expect(await backgroundAlpha(quickLink)).toBeGreaterThan(0.95);
    await quickLink.screenshot({ path: `${ARTIFACTS}/hover-explore-quick-link-${colorScheme}.png` });

    await expectNoAxeViolations(page);

    await page.goto("/timeline");
    const item = page.locator('a[href="/product/iphone-17e"]');
    await item.waitFor();
    await item.hover();
    const timelineAlpha = await backgroundAlpha(item);
    expect(timelineAlpha).toBeGreaterThan(0);
    expect(timelineAlpha).toBeLessThan(0.25);
    await item.locator("xpath=ancestor::ul[contains(@class,'month-card')]").screenshot({
      path: `${ARTIFACTS}/hover-timeline-item-${colorScheme}.png`,
    });
    await expectNoAxeViolations(page);

    await page.goto("/buyers-guide");
    const row = page.locator(".buy-guide-row").first();
    await row.waitFor();
    await row.hover();
    expect(await backgroundAlpha(row)).toBeGreaterThan(0.95);
    await row.screenshot({ path: `${ARTIFACTS}/hover-buy-guide-row-${colorScheme}.png` });
    await expectNoAxeViolations(page);
  });
}
