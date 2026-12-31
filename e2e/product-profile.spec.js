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

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test("released product modal keeps catalog context, facts, related products, and close behavior", async ({ page }) => {
  await page.goto("/timeline");
  const productLink = page.locator('a[href="/product/iphone-18-pro"]');
  await productLink.waitFor();
  await productLink.scrollIntoViewIfNeeded();
  const timelineScroll = await page.evaluate(() => window.scrollY);
  await productLink.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(dialog.locator(".product-hero-date")).toHaveText(/^Released /);
  await expect(page.locator("#product-timeline")).toBeVisible();
  await expect(dialog.locator(".product-nav-button")).toHaveCount(0);
  await expect(dialog.locator(".product-card-family, .mobile-nav-button").first()).toBeHidden();
  await expect(dialog.getByRole("heading", { name: "At a glance" })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Dates" })).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "Related products" })).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(dialog.locator("#suggest-button")).toBeVisible();
  await expect(dialog.locator("#suggest-button")).toHaveAttribute("target", "_blank");
  await expect(dialog.locator("#suggest-button")).toHaveAttribute("rel", "noopener noreferrer");
  await expect(dialog.locator("#suggest-button .external-link-icon")).toHaveCount(0);
  await expect(dialog.locator(".product-profile-meta #suggest-button")).toHaveText("Report an issue");
  await expect(dialog.locator("#suggest-button svg")).toHaveCount(1);
  const email = new URL(await dialog.locator("#suggest-button").getAttribute("href"));
  expect(email.protocol).toBe("mailto:");
  expect(email.searchParams.get("subject")).toMatch(/^Issue with /);
  expect(email.searchParams.get("body")).toContain("https://appleblueprints.com/product/");
  await expect(dialog.locator(".product-facts-table")).toContainText("From $1,199");
  await expect(dialog.locator(".product-facts-table")).not.toContainText("Announced");
  await expect(dialog.locator(".product-facts-table")).not.toContainText("Released");
  await expect(dialog.locator(".product-dates-table")).toContainText("Announced");
  await expect(dialog.locator(".product-dates-table")).toContainText("Released");

  const related = dialog.locator(".related-product-card").first();
  const relatedName = (await related.locator(".related-product-name").innerText()).trim();
  await related.click();
  await expect(page.getByRole("dialog").getByRole("heading", { name: relatedName })).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/product/`));

  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => window.scrollY)).toBe(timelineScroll);

  await page.goto("/buyers-guide/product/iphone-18-pro");
  await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Buyer's Guide" })).toBeVisible();
  await page.locator(".close-button").click();
  await expect(page).toHaveURL(/\/buyers-guide$/);
});

test("rumored product modal labels the rumor and hides price and availability", async ({ page }) => {
  await page.goto("/product/iphone-18");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 18" })).toBeVisible();
  await expect(dialog.locator(".product-hero-date")).toHaveText("Expected Early 2027");
  await expect(dialog.locator(".product-status-label")).toContainText("Rumored");
  await expect(dialog.getByText("This product is rumored.")).toBeVisible();
  await expect(dialog.locator(".product-hero").getByText(/From \$|Launch price:|Launched at \$/)).toHaveCount(0);
  await expect(dialog.locator(".product-availability-badge")).toHaveCount(0);
  await expect(dialog.locator(".product-facts-table")).not.toContainText("Starting price");
  await expect(dialog.locator(".product-facts-table")).not.toContainText("Availability");
  await expect(dialog.getByRole("heading", { name: "What's expected to change" })).toBeVisible();
  await expect(dialog.locator(".product-dates-table")).toContainText("Expected");
});

const screenshotCases = [
  { viewport: { name: "desktop", width: 1440, height: 1100 }, colorScheme: "light" },
  { viewport: { name: "desktop", width: 1440, height: 1100 }, colorScheme: "dark" },
  { viewport: { name: "mobile", width: 390, height: 844 }, colorScheme: "light" },
];

for (const { viewport, colorScheme } of screenshotCases) {
  test.describe(`product modal ${viewport.name} ${colorScheme}`, () => {
    test.use({
      viewport: { width: viewport.width, height: viewport.height },
      colorScheme,
    });

    test("released and rumored modals, overflow, and WCAG AA", async ({ page }) => {
      await page.goto("/product/airpods-pro-3rd-generation");
      const releasedDialog = page.getByRole("dialog");
      await expect(releasedDialog.getByRole("heading", { name: "AirPods Pro (3rd generation)" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
      await releasedDialog.locator(".product-hero-actions").screenshot({
        path: `${ARTIFACTS}/modal-actions-${viewport.name}-${colorScheme}.png`,
      });
      await page.screenshot({
        path: `${ARTIFACTS}/modal-released-${viewport.name}-${colorScheme}.png`,
      });

      await page.goto("/product/iphone-18");
      await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
      await page.screenshot({
        path: `${ARTIFACTS}/modal-rumored-${viewport.name}-${colorScheme}.png`,
      });
    });
  });
}

for (const colorScheme of ["light", "dark"]) {
  test.describe(`product modal mobile dark extra ${colorScheme}`, () => {
    test.use({
      viewport: { width: 390, height: 844 },
      colorScheme,
    });

    test("mobile overflow and WCAG AA", async ({ page }) => {
      test.skip(colorScheme === "light", "Light mobile screenshots are covered above");
      await page.goto("/product/iphone-18-pro");
      await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
      await page.goto("/product/iphone-18");
      await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 18" })).toBeVisible();
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
    });
  });
}
