import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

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

async function measureHoverPill(item) {
  return item.evaluate((node) => {
    const card = node.closest(".month-card");
    const text = node.querySelector(".product-item-text");
    const itemBox = node.getBoundingClientRect();
    const cardBox = card.getBoundingClientRect();
    const textBox = text.getBoundingClientRect();
    const styles = getComputedStyle(node);
    const paddingRight = Number.parseFloat(styles.paddingRight);
    return {
      itemWidth: itemBox.width,
      cardWidth: cardBox.width,
      itemRight: itemBox.right,
      cardRight: cardBox.right,
      textRight: textBox.right,
      paddingRight,
      overflow: node.scrollWidth - node.clientWidth,
      textOverflow: text.scrollWidth - text.clientWidth,
    };
  });
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

for (const colorScheme of ["light", "dark"]) {
  for (const viewport of [
    { name: "mobile", width: 390, height: 844 },
    { name: "desktop", width: 1440, height: 1100 },
  ]) {
    test(`${viewport.name} ${colorScheme} timeline product hover pill wraps the label`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: viewport.width, height: viewport.height });
      await page.goto("/timeline");
      const item = page.locator('a[href="/product/iphone-17e"]');
      await item.waitFor();
      await item.scrollIntoViewIfNeeded();

      const card = item.locator("xpath=ancestor::ul[contains(@class,'month-card')]");
      await expect(card.getByRole("heading", { name: "march" })).toBeVisible();

      await item.hover();
      const hovered = await measureHoverPill(item);
      expect(hovered.itemWidth).toBeLessThan(hovered.cardWidth - 24);
      expect(hovered.itemRight).toBeLessThanOrEqual(hovered.cardRight + 1);
      expect(hovered.textRight + hovered.paddingRight).toBeLessThanOrEqual(hovered.itemRight + 1.5);
      expect(hovered.overflow).toBeLessThanOrEqual(1);
      expect(hovered.textOverflow).toBeLessThanOrEqual(1);

      const longName = page
        .locator(".month-card .product-item")
        .filter({ hasText: "MacBook Pro 16-inch (M5 Pro / M5 Max)" });
      await expect(longName.first()).toBeVisible();
      const longBox = await longName.first().evaluate((node) => {
        const cardEl = node.closest(".month-card");
        const itemBox = node.getBoundingClientRect();
        const cardBox = cardEl.getBoundingClientRect();
        return {
          itemRight: itemBox.right,
          cardRight: cardBox.right,
          itemWidth: itemBox.width,
          cardWidth: cardBox.width,
          overflow: node.scrollWidth - node.clientWidth,
        };
      });
      expect(longBox.itemRight).toBeLessThanOrEqual(longBox.cardRight + 1);
      expect(longBox.itemWidth).toBeLessThanOrEqual(longBox.cardWidth + 1);
      expect(longBox.overflow).toBeLessThanOrEqual(1);

      if (viewport.name === "desktop") {
        await page.mouse.move(0, 0);
        await item.hover();
        await card.screenshot({ path: `${ARTIFACTS}/timeline-month-hover-${colorScheme}.png` });
      }

      await item.focus();
      await expect(item).toBeFocused();
      const focused = await measureHoverPill(item);
      expect(focused.itemWidth).toBeLessThan(focused.cardWidth - 24);
      const outline = await item.evaluate((node) => getComputedStyle(node).outlineStyle);
      expect(outline).not.toBe("none");

      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
    });
  }
}

test("the timeline has no empty headings, including the No date yet group", async ({ page }) => {
  await page.goto("/timeline");
  await expect(page.getByRole("heading", { name: "No date yet" })).toBeVisible();
  await expect(page.locator(".year-list h3:empty")).toHaveCount(0);
});
