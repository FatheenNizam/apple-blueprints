import { expect, test } from "@playwright/test";

test("modal keeps 32px above and below at 1280x600 and scrolls inside", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await page.goto("/product/macbook-pro-14-inch-m3");
  const dialog = page.getByRole("dialog", { name: "MacBook Pro 14-inch M3 · M3 Pro · M3 Max" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("heading", { name: "MacBook Pro 14-inch", exact: true })).toBeVisible();
  await expect(dialog.locator(".product-chips")).toHaveText("M3 · M3 Pro · M3 Max");

  const box = await dialog.boundingBox();
  expect(Math.round(box.y)).toBeGreaterThanOrEqual(32);
  expect(Math.round(600 - box.y - box.height)).toBeGreaterThanOrEqual(32);
  await expect(dialog.locator(".product-card-family, .mobile-nav-button").first()).toBeHidden();

  const content = dialog.locator(".product-card-content");
  await content.evaluate((node) => node.scrollTo(0, node.scrollHeight));
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

for (const [width, height] of [[320, 568], [393, 852]]) {
  test(`phone popup puts the picture first with one navigation at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/product/macbook-pro-14-inch-m3");
    const dialog = page.getByRole("dialog");
    await expect(dialog.locator(".product-image")).toBeVisible();
    expect(await dialog.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    await expect(dialog.locator(".product-card-family")).toHaveCount(0);
    await expect(dialog.getByRole("button", { name: /^(Previous|Next) product$/ })).toHaveCount(0);

    // Picture, badges, date and price, name, description, Amazon, actions and buying card.
    const order = [".product-hero-media", ".product-hero-meta", ".product-name", ".product-description", ".product-hero-actions", ".release-cycle"];
    const tops = [];
    for (const selector of order) tops.push((await dialog.locator(selector).boundingBox()).y);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    const media = await dialog.locator(".product-hero-media").boundingBox();
    expect(Math.abs(media.x + media.width / 2 - width / 2)).toBeLessThanOrEqual(1);

    const close = await dialog.getByRole("button", { name: "Close" }).boundingBox();
    const footer = await dialog.locator(".product-card-footer").boundingBox();
    // No strip at the top: the scrolling area starts at the screen edge and only Close floats over it.
    expect((await dialog.locator(".product-card-content").boundingBox()).y).toBe(0);
    // In the first view Close sits beside the picture, not on it.
    expect(media.x + media.width).toBeLessThanOrEqual(close.x);
    await dialog.locator(".product-card-content").evaluate((node) => node.scrollTo(0, node.scrollHeight));
    expect(await dialog.getByRole("button", { name: "Close" }).boundingBox()).toEqual(close);
    expect(await dialog.locator(".product-card-footer").boundingBox()).toEqual(footer);
    expect(Math.round(footer.y + footer.height)).toBe(height);
    // Scrolled content passes under Close, which stays on top and can be tapped.
    expect(await dialog.getByRole("button", { name: "Close" }).evaluate((button) => {
      const box = button.getBoundingClientRect();
      return button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
    })).toBe(true);

    await dialog.locator(".generation-nav-step:not(.is-empty)").first().click();
    await expect(page).not.toHaveURL(/macbook-pro-14-inch-m3$/);
    await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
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
  { width: 1440, height: 2400, taller: 3200, gap: 32 },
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

      await expect(dialog.locator(".product-nav-button")).toHaveCount(0);
      if (slug === "macbook-pro-14-inch-m3") await expect(dialog.locator(".generation-nav-step").first()).toBeVisible();
    });
  }
}

// What's new cards: every row fills the width with equal cards, icon and copy are centred on each other.
for (const [width, rows] of [
  [1440, { 1: [1], 2: [2], 3: [3], 4: [2, 2], 5: [3, 2], 6: [3, 3], 7: [3, 2, 2] }],
  [800, { 1: [1], 2: [2], 3: [2, 1], 4: [2, 2], 5: [2, 2, 1], 6: [2, 2, 2], 7: [2, 2, 2, 1] }],
  [390, { 1: [1], 2: [1, 1], 4: [1, 1, 1, 1] }],
  [320, { 2: [1, 1] }],
]) {
  test(`What's new cards fill the row at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/product/macbook-pro-14-inch-m3");
    await page.locator(".whats-new-tile").first().waitFor();
    for (const [count, expected] of Object.entries(rows)) {
      const result = await page.locator(".whats-new-grid").evaluate((grid, total) => {
        const template = grid.querySelector("li");
        grid.dataset.template ||= template.outerHTML;
        grid.innerHTML = grid.dataset.template.repeat(total);
        const long = "Supercalifragilisticexpialidocious".repeat(3) + " and a much longer description of the change".repeat(4);
        grid.querySelector(".whats-new-copy").textContent = long;
        const middle = (node) => node.getBoundingClientRect().top + node.getBoundingClientRect().height / 2;
        const tiles = [...grid.children].map((tile) => {
          const box = tile.getBoundingClientRect();
          return {
            top: Math.round(box.top),
            left: box.left,
            right: box.right,
            width: box.width,
            offset: middle(tile.querySelector(".whats-new-copy")) - middle(tile.querySelector(".whats-new-icon")),
            overflow: tile.scrollWidth - tile.clientWidth,
          };
        });
        const bounds = grid.getBoundingClientRect();
        const card = grid.closest(".product-card-content");
        return { tiles, left: bounds.left, right: bounds.right, overflow: card.scrollWidth - card.clientWidth };
      }, Number(count));
      const lines = [...new Set(result.tiles.map((tile) => tile.top))].map((top) => result.tiles.filter((tile) => tile.top === top));
      expect(lines.map((line) => line.length), `${count} cards`).toEqual(expected);
      for (const line of lines) {
        expect(Math.abs(line[0].left - result.left)).toBeLessThan(1);
        expect(Math.abs(line.at(-1).right - result.right)).toBeLessThan(1);
        for (const tile of line) expect(Math.abs(tile.width - line[0].width)).toBeLessThan(1);
      }
      for (const tile of result.tiles) {
        expect(Math.abs(tile.offset)).toBeLessThan(1);
        expect(tile.overflow).toBeLessThanOrEqual(0);
      }
      expect(result.overflow).toBeLessThanOrEqual(0);
    }
  });
}

for (const [width, height] of [[393, 852], [1280, 800]]) {
  test(`product popup has no divider lines at ${width}x${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/product/macbook-pro-14-inch-m3");
    for (const selector of [".product-card-content", ".next-up", ".product-sources-section", ".product-card-footer"]) {
      await expect(page.locator(`.product-card ${selector}`)).toHaveCSS("border-top-width", "0px");
    }
  });
}

test("close release dates stay apart when the popup is measured again", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/product/macbook-pro-14-inch-m3");
  const labels = page.locator(".product-card .release-timeline-label:not(.is-today-label)");
  await expect(labels).toHaveCount(2);

  const touching = () =>
    labels.evaluateAll((nodes) => {
      const [first, second] = nodes.map((node) => node.getBoundingClientRect());
      return second.left < first.right + 4 && second.top < first.bottom;
    });
  for (const width of [320, 1280, 320, 360, 320]) {
    await page.setViewportSize({ width, height: 800 });
    await expect.poll(touching, { message: `${width}px` }).toBe(false);
  }
});
