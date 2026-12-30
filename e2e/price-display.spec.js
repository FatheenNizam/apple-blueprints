import { expect, test } from "@playwright/test";

const VISIBLE_USD_PRICE = /\$[0-9][0-9,]*(?:\.[0-9]+)?\s+USD\b/;

const PRICE_SELECTORS = [
  ".explore-product-price",
  ".buy-guide-price",
  ".compare-header-price",
  ".product-hero-price",
  ".product-starting-price",
  ".related-product-price",
  ".deals-current-amount",
  ".deals-current-price",
  ".deals-reference-price",
  ".deals-savings-badge",
  ".deals-card-price",
  ".product-facts-table",
  ".whats-new-copy",
  ".product-description",
  ".compare-feature-list",
];

async function expectCleanVisiblePrices(page) {
  for (const selector of PRICE_SELECTORS) {
    const texts = await page.locator(selector).allInnerTexts();
    for (const text of texts) {
      expect(text, `${selector} should not include a USD suffix`).not.toMatch(VISIBLE_USD_PRICE);
      expect(text, `${selector} should not include USD`).not.toContain("USD");
    }
  }
}

test("visible prices omit the USD suffix on catalog, deals, and product pages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1100 });

  await page.goto("/timeline");
  await page.locator('a[href="/product/iphone-18-pro"]').waitFor();
  await expectCleanVisiblePrices(page);

  await page.goto("/explore");
  await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
  await expect(page.locator(".explore-product-price").first()).toHaveText(/^From \$[0-9,]+$/);
  await expectCleanVisiblePrices(page);

  await page.goto("/compare?products=iphone-17,iphone-16");
  await expect(page.locator(".compare-header-price").first()).toBeVisible();
  await expect(page.locator(".compare-header-price", { hasText: "From $929" })).toBeVisible();
  await expect(page.locator(".compare-header-price", { hasText: "From $829" })).toBeVisible();
  await expectCleanVisiblePrices(page);

  await page.goto("/buyers-guide");
  await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
  await expect(page.locator(".buy-guide-price").first()).toHaveText(/^(From|Launched at) \$[0-9,]+$/);
  await expectCleanVisiblePrices(page);

  await page.goto("/deals");
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
  await expect(page.locator(".deals-current-amount").first()).toHaveText(/^\$[0-9,.]+$/);
  await expectCleanVisiblePrices(page);

  await page.goto("/product/iphone-18-pro");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 18 Pro" })).toBeVisible();
  await expect(dialog.locator(".product-hero-price")).toHaveText("From $1,199");
  await expect(dialog.locator(".product-facts-table")).toContainText("From $1,199");
  await expectCleanVisiblePrices(page);

  const jsonLd = await page.locator('script[type="application/ld+json"]').allTextContents();
  expect(jsonLd.some((entry) => entry.includes('"priceCurrency":"USD"'))).toBe(true);
});

test("prices are medium weight and card product names match the deal grid", async ({ page }) => {
  const style = (locator) =>
    locator.first().evaluate((node) => {
      const { fontFamily, fontSize, fontWeight, lineHeight } = getComputedStyle(node);
      return { fontFamily, fontSize, fontWeight, lineHeight };
    });

  await page.goto("/deals");
  const grid = await style(page.locator(".deals-card-name"));
  expect(grid.fontWeight).toBe("600");
  await expect(page.locator(".deals-current-amount").first()).toHaveCSS("font-weight", "500");
  await expect(page.locator(".deals-reference-price").first()).toHaveCSS("font-weight", "500");
  expect(await style(page.locator(".deals-best .home-tile-name"))).toEqual(grid);

  for (const [path, name] of [
    ["/", ".home-tile-name"],
    ["/explore", ".explore-product-name"],
    ["/buyers-guide", ".buy-guide-model"],
    ["/product/iphone-18-pro", ".related-product-name"],
  ]) {
    await page.goto(path);
    await expect(page.locator(name).first()).toBeVisible();
    expect(await style(page.locator(name)), name).toEqual(grid);
    const amount = page.locator(`${name} ~ * .price-amount`).first();
    await expect(amount).toHaveCSS("font-weight", "500");
    // The words around an amount keep their own weight.
    expect(await amount.evaluate((node) => getComputedStyle(node.parentElement).fontWeight)).toBe("400");
  }
});
