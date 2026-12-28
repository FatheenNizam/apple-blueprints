import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

async function openAndClose(page, link, how = "button") {
  await link.evaluate((node) =>
    window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 200, behavior: "instant" }),
  );
  const url = page.url();
  // Read the position at the moment of the click: click() may scroll first if the link is still moving.
  await page.evaluate(() =>
    window.addEventListener("click", () => (window.__scrollAtClick = window.scrollY), { capture: true, once: true }),
  );
  await link.click();
  const scroll = await page.evaluate(() => window.__scrollAtClick);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
  if (how === "button") {
    await page.locator(".close-button").click();
  } else {
    await page.keyboard.press("Escape");
  }
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(url);
  expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
}

for (const viewport of viewports) {
  test.describe(`closing the product pop-up on ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("returns to the home page from every home section", async ({ page }) => {
      await page.goto("/");
      for (const id of ["home-good", "home-wait", "home-soon"]) {
        await openAndClose(page, page.locator(`section[aria-labelledby="${id}"] a.home-tile`).first());
      }
      const deal = page.locator('section[aria-labelledby="home-deals"] .deals-card a.card-link[href^="/deals/product/"]').first();
      await openAndClose(page, deal, "escape");
    });

    test("returns home after moving to a related product", async ({ page }) => {
      await page.goto("/");
      await page.locator("a.home-tile").first().click();
      const dialog = page.getByRole("dialog");
      await dialog.locator("a.related-product-card").first().click();
      await expect(page).toHaveURL(/\/product\//);
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/$/);
    });

    test("keeps the section and filter on other pages", async ({ page }) => {
      await page.goto("/buyers-guide#mac");
      await expect(page.locator("#mac")).toBeVisible();
      await openAndClose(page, page.locator("#mac a.buy-guide-row").first());
      await page.goto("/deals?tab=all");
      await openAndClose(page, page.locator('.deals-card a.card-link[href^="/deals/product/"]').first());
    });

    test("a product link opened directly closes to its section", async ({ page }) => {
      await page.goto("/buyers-guide/product/iphone-18-pro");
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/buyers-guide$/);
    });
  });
}
