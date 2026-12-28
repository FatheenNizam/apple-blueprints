import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { pickCardDeals } from "../src/cardDeals.js";

const deals = pickCardDeals(JSON.parse(fs.readFileSync(new URL("../src/data/deals.json", import.meta.url))).deals);
const deal = deals["macbook-air-13-inch-m5"];

test.skip(!deal, "no MacBook Air deal today");

const hoursAfterCheck = (hours) => new Date(Date.parse(deal?.verifiedAt ?? 0) + hours * 3600e3);

test("a product with a deal shows it instead of the Amazon price check", async ({ page }) => {
  await page.clock.setFixedTime(hoursAfterCheck(1));
  for (const width of [1288, 320]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/product/macbook-air-13-inch-m5");
    const dialog = page.getByRole("dialog");
    const box = dialog.locator(".product-deal");
    await expect(box).toBeVisible();
    await expect(box.locator("del")).toContainText(/\$[\d,]+/);
    await expect(box.locator(".deals-savings-badge")).toContainText(/Save \$[\d,]+/);
    await expect(box).toContainText("Apple Certified Refurbished");
    await expect(box).toContainText("View deal");
    // The button stays beside the price on phones too, as on desktop.
    const copy = await box.locator(".product-deal-copy").boundingBox();
    const button = await box.locator(".product-deal-button").boundingBox();
    expect(button.x).toBeGreaterThanOrEqual(copy.x + copy.width);
    expect(button.y).toBeLessThan(copy.y + copy.height);
    await expect(box).toHaveAttribute("href", deal.directUrl);
    await expect(box).toHaveAttribute("target", "_blank");
    await expect(dialog.getByRole("link", { name: /Check price on Amazon/ })).toHaveCount(0);
    const overflow = await dialog.evaluate((element) => element.scrollWidth - element.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  }
  const results = await new AxeBuilder({ page }).include(".product-deal").withTags(["wcag2a", "wcag2aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
});

test("the Amazon price check comes back without a current deal", async ({ page }) => {
  await page.clock.setFixedTime(hoursAfterCheck(72));
  await page.goto("/product/macbook-air-13-inch-m5");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("link", { name: /Check price on Amazon/ })).toBeVisible();
  await expect(dialog.locator(".product-deal")).toHaveCount(0);
  // Boxed like a deal, and the whole box opens the link.
  const box = dialog.locator(".product-amazon");
  await expect(box).toHaveCSS("border-top-width", "1px");
  await expect(box).toHaveCSS("border-top-left-radius", "12px");
  await box.scrollIntoViewIfNeeded();
  const hit = await box.locator(".product-amazon-note").evaluate((note) => {
    const rect = note.getBoundingClientRect();
    return document.elementFromPoint(rect.x + 4, rect.y + rect.height / 2)?.className;
  });
  expect(hit).toBe("product-amazon-link");
});
