import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

for (const [name, width, height] of [
  ["desktop", 1440, 900],
  ["mobile", 375, 812],
]) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`landing page ${name} ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme });

      test("shows advice and deals, fits the screen and passes accessibility checks", async ({ page }) => {
        const errors = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto("/");
        await expect(page.getByRole("heading", { level: 1, name: "Buy it now, or wait?" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Verified deals" })).toBeVisible();
        await expect(page.getByRole("heading", { name: "Coming next" })).toBeVisible();
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow).toBeLessThanOrEqual(0);
        const results = await new AxeBuilder({ page }).analyze();
        expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes[0].target}`)).toEqual([]);
        expect(errors).toEqual([]);
      });
    });
  }
}

test("landing page links lead to the right places", async ({ page }) => {
  await page.goto("/");
  await page.locator(".home-actions").getByRole("link", { name: "Buyer's Guide" }).click();
  await expect(page).toHaveURL(/\/buyers-guide$/);
  await page.goto("/");
  await page.locator(".home-categories a").first().click();
  await expect(page).toHaveURL(/\/buyers-guide#/);
  await page.goto("/#timeline-year-2025");
  await expect(page).toHaveURL(/\/timeline#timeline-year-2025$/);
});

test("the navbar and footer logos open the landing page", async ({ page }) => {
  for (const logo of ["#site-title", ".footer-brand-link"]) {
    await page.goto("/explore");
    await page.locator(logo).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Buy it now, or wait?" })).toBeVisible();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.locator(logo).click();
    await expect(page).toHaveURL(/:\d+\/$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  }
});

test("the label explanations open in place and stay accessible", async ({ page }) => {
  await page.goto("/");
  const summary = page.getByText("What do the labels mean?");
  await expect(page.getByText("It came out recently. Buy with confidence.")).toBeHidden();
  // Scroll there first, so the page is not still gliding when the position is measured.
  await summary.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  await summary.focus();
  const scroll = await page.evaluate(() => window.scrollY);
  await page.keyboard.press("Enter");
  await expect(page.getByText("It came out recently. Buy with confidence.")).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  await expect(page).toHaveURL(/:\d+\/$/);
  const results = await new AxeBuilder({ page }).include(".home-labels").analyze();
  expect(results.violations).toEqual([]);
});
