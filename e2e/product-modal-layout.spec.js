import { expect, test } from "@playwright/test";

for (const { width, height, gap } of [
  { width: 1280, height: 600, gap: 32 },
  { width: 320, height: 568, gap: 16 },
]) {
  test(`modal keeps ${gap}px above and below at ${width}x${height} and scrolls inside`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/product/macbook-pro-14-inch-m3");
    const dialog = page.getByRole("dialog", { name: "MacBook Pro 14-inch M3 · M3 Pro · M3 Max" });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "MacBook Pro 14-inch", exact: true })).toBeVisible();
    await expect(dialog.locator(".product-chips")).toHaveText("M3 · M3 Pro · M3 Max");

    const box = await dialog.boundingBox();
    expect(Math.round(box.y)).toBeGreaterThanOrEqual(gap);
    expect(Math.round(height - box.y - box.height)).toBeGreaterThanOrEqual(gap);

    const content = dialog.locator(".product-card-content");
    await content.evaluate((node) => node.scrollTo(0, node.scrollHeight));
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
}

test("a product without chips keeps its full name", async ({ page }) => {
  await page.goto("/product/airpods-pro-3rd-generation");
  const dialog = page.getByRole("dialog", { name: "AirPods Pro (3rd generation)" });
  await expect(dialog).toBeVisible();
  await expect(dialog.locator(".product-chips")).toHaveCount(0);
});

// Tall screens: content that fits keeps its natural height and does not scroll.
for (const { width, height, taller, gap } of [
  { width: 1440, height: 2600, taller: 3200, gap: 32 },
  { width: 390, height: 3000, taller: 3600, gap: 16 },
]) {
  for (const slug of ["macbook-pro-14-inch-m3", "apple-polishing-cloth"]) {
    test(`${slug} has natural height and no scrolling at ${width}x${height}`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width, height });
      await page.goto(`/product/${slug}`);
      const dialog = page.getByRole("dialog");
      await expect(dialog.locator(".product-image")).toBeVisible();
      const measure = () =>
        dialog.evaluate(async (card) => {
          await Promise.all([...card.querySelectorAll("img")].map((img) => img.decode().catch(() => {})));
          const content = card.querySelector(".product-card-content");
          const box = card.getBoundingClientRect();
          return { top: box.top, bottom: window.innerHeight - box.bottom, card: box.height, client: content.clientHeight, scroll: content.scrollHeight };
        });
      const first = await measure();
      console.log(testInfo.title, JSON.stringify(first));
      expect(first.scroll).toBeLessThanOrEqual(first.client);
      expect(first.top).toBeGreaterThan(gap);
      expect(Math.abs(first.top - first.bottom)).toBeLessThanOrEqual(1);
      await dialog.locator(".product-card-content").evaluate((node) => node.scrollTo(0, 1000));
      expect(await dialog.locator(".product-card-content").evaluate((node) => node.scrollTop)).toBe(0);

      await page.setViewportSize({ width, height: taller });
      expect((await measure()).card).toBeCloseTo(first.card, 0);

      await expect(dialog.locator(".product-nav-button, .product-card-chrome")).toHaveCount(0);
      if (slug === "macbook-pro-14-inch-m3") await expect(dialog.locator(".generation-nav-step").first()).toBeVisible();
    });
  }
}
