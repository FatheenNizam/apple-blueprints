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

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test("released product profile shows breadcrumb, facts, related products, and buyer's guide context", async ({
  page,
}) => {
  await page.goto("/product/iphone-18-pro");
  await expect(page.getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Back to Timeline" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Timeline");
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("iPhone");
  await expect(page.getByRole("heading", { name: "At a glance" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Dates" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Related products" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(page.locator("#suggest-button")).toBeVisible();
  await expect(page.getByRole("button", { name: /Compare/ })).toHaveCount(0);
  await expect(page.locator("#product-timeline")).toHaveCount(0);
  await expect(page.locator(".product-facts-table")).toContainText("From $1,199");

  await page.getByRole("link", { name: "Back to Timeline" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Timeline" })).toBeVisible();

  await page.goto("/buyers-guide/product/iphone-18-pro");
  await expect(page.getByRole("link", { name: "Back to Buyer's Guide" })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toContainText("Buyer's Guide");
  await page.getByRole("link", { name: "Back to Buyer's Guide" }).click();
  await expect(page).toHaveURL(/\/buyers-guide$/);
});

test("rumored product profile labels the rumor and hides price and availability", async ({ page }) => {
  await page.goto("/product/iphone-18");
  await expect(page.getByRole("heading", { name: "iPhone 18" })).toBeVisible();
  await expect(page.locator(".product-status-label")).toContainText("Rumored");
  await expect(page.getByText("This product is rumored.")).toBeVisible();
  await expect(page.locator(".product-hero").getByText(/From \$/)).toHaveCount(0);
  await expect(page.locator(".product-availability-badge")).toHaveCount(0);
  await expect(page.locator(".product-facts-table")).not.toContainText("Starting price");
  await expect(page.locator(".product-facts-table")).not.toContainText("Availability");
  await expect(page.getByRole("heading", { name: "What's expected to change" })).toBeVisible();
});

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`product profile ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("released and rumored profiles, overflow, and WCAG AA", async ({ page }) => {
        await page.goto("/product/iphone-18-pro");
        await expect(page.getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        await page.screenshot({
          path: `${ARTIFACTS}/profile-released-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });

        await page.goto("/product/iphone-18");
        await expect(page.getByRole("heading", { name: "iPhone 18" })).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        await page.screenshot({
          path: `${ARTIFACTS}/profile-rumored-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });
      });
    });
  }
}
