import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGES = [
  "/guides",
  "/guides/ipad-vs-ipad-air",
  "/guides/macbook-neo-vs-macbook-air",
  "/guides/iphone-17e-vs-iphone-17",
  "/guides/apple-watch-se-vs-series-12",
  "/guides/airpods-5-vs-airpods-pro-3",
  "/how-we-decide",
];

for (const colorScheme of ["light", "dark"]) {
  test(`guide pages are readable and fit a phone screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of PAGES) {
        await page.goto(path);
        await expect(page.locator(".guide-page h2")).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).include(".guide-page").analyze();
        expect(violations.map((violation) => violation.id), path).toEqual([]);
      }
    }
  });
}

test("a comparison is reachable from the homepage and opens products over itself", async ({ page }) => {
  await page.goto("/");
  await page.locator(".home-guides").getByRole("link", { name: "iPad or iPad Air?" }).click();
  await expect(page).toHaveURL(/\/guides\/ipad-vs-ipad-air$/);

  const cards = page.locator(".guide-card");
  await expect(cards).toHaveCount(2);
  for (const card of await cards.all()) {
    await expect(card.locator(".guide-price")).toContainText("$");
    await expect(card.locator(".guide-buy")).toHaveAttribute("href", /tag=blueprints00-20/);
  }

  await cards.first().getByRole("link", { name: "iPad (A16)", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/guides\/ipad-vs-ipad-air$/);
});
