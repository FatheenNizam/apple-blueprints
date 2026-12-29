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
