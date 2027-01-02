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

    test("Escape pressed before the scripts have loaded still closes a direct product link", async ({ page }) => {
      let release;
      const held = new Promise((resolve) => (release = resolve));
      // The built site writes the pop-up into the page; the development server does not, so stand one in.
      await page.route(/\/product\/iphone-18-pro$/, async (route) => {
        const response = await route.fetch();
        const body = await response.text();
        await route.fulfill({
          response,
          body: body.replace('<div id="modal"></div>', '<div id="modal"><div data-prerendered><div role="dialog">Written</div></div></div>'),
        });
      });
      // Hold the app's own script, built or not.
      await page.route(/(\/assets\/.*\.js|\/index\.jsx)$/, async (route) => {
        await held;
        await route.continue();
      });
      await page.goto("/product/iphone-18-pro", { waitUntil: "commit" });
      await page.locator("#modal [role=dialog]").waitFor({ state: "attached" });
      await page.keyboard.press("Escape");
      // Keep the scripts held long enough for the key to reach the page first.
      await page.waitForTimeout(1000);
      release();
      await expect(page).not.toHaveURL(/\/product\//);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    });

    test("a product link opened directly closes to its section", async ({ page }) => {
      await page.goto("/buyers-guide/product/iphone-18-pro");
      await page.getByRole("dialog").waitFor();
      await page.keyboard.press("Escape");
      await expect(page).toHaveURL(/\/buyers-guide$/);
    });
  });
}
