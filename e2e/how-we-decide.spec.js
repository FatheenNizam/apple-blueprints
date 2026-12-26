import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

for (const colorScheme of ["light", "dark"]) {
  test(`How we decide is readable and fits a phone screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/how-we-decide");
      await expect(page.getByRole("heading", { level: 2, name: "How we decide" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).include(".how-page").analyze();
      expect(violations.map((violation) => violation.id)).toEqual([]);
    }
  });
}

test("How we decide is linked from the footer", async ({ page }) => {
  await page.goto("/");
  await page.locator("#footer").getByRole("link", { name: "How we decide" }).click();
  await expect(page).toHaveURL(/\/how-we-decide$/);
  await expect(page).toHaveTitle("How we decide: buy now or wait | Apple Blueprints");
});
