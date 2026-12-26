import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const FIRST = "Buy now or wait? Apple's lineup this December";

for (const colorScheme of ["light", "dark"]) {
  test(`News is readable and fits a phone screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [path, heading] of [
        ["/news", "What's new"],
        ["/news/2026-12-26-buy-now-or-wait-december", FIRST],
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).include(".news-page").analyze();
        expect(violations.map((violation) => violation.id)).toEqual([]);
      }
      // Product pictures stay inside their coloured boxes.
      const spilled = await page.locator(".news-block").evaluateAll((blocks) =>
        blocks.filter((block) =>
          [...block.querySelectorAll("a")].some((a) => a.getBoundingClientRect().bottom > block.getBoundingClientRect().bottom),
        ).length,
      );
      expect(spilled).toBe(0);
    }
  });
}

test("News is reached from the footer, and an article leads to a product and back", async ({ page }) => {
  await page.goto("/");
  await page.locator("#footer").getByRole("link", { name: "What's new" }).click();
  await page.locator(".news-page").getByRole("link", { name: FIRST }).click();
  await expect(page).toHaveURL(/\/news\/2026-12-26-buy-now-or-wait-december$/);
  await expect(page).toHaveTitle(`${FIRST} | Apple Blueprints`);

  // Every picture on the article loads, and so does the one used for sharing.
  const images = page.locator(".news-page img");
  expect(await images.count()).toBeGreaterThan(10);

  // The quick answer jumps to its section, and cards carry price and rumor.
  await page.getByRole("navigation", { name: "Quick answer" }).getByRole("button", { name: /Good to buy/ }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Good to buy" })).toBeInViewport();
  await expect(page.locator(".news-page").getByRole("link", { name: "MacBook Neo" })).toContainText(/From \$\d/);
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((node) => node.naturalWidth)).toBeGreaterThan(0);
  }
  const share = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await page.request.get(new URL(share).pathname)).headers()["content-type"]).toBe("image/jpeg");

  await page.locator(".news-page").getByRole("link", { name: "MacBook Neo" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: FIRST })).toBeVisible();
});

test("an article that does not exist says so", async ({ page }) => {
  await page.goto("/news/no-such-article");
  await expect(page.locator(".news-page")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /not found/i })).toBeVisible();
});
