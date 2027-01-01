import { expect, test } from "@playwright/test";

const viewports = [
  { name: "desktop", width: 1280, height: 800 },
  { name: "mobile", width: 390, height: 844 },
];

const focusInDialog = (page) =>
  page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')));

const scrolled = (page) => page.locator(".product-card-content").evaluate((node) => node.scrollTop);

async function openFromTimeline(page) {
  await page.goto("/timeline");
  await page.locator('a[href="/product/iphone-17"]').first().focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog", { name: "iPhone 17", exact: true })).toBeFocused();
}

for (const viewport of viewports) {
  test.describe(`product pop-up keyboard use on ${viewport.name}`, () => {
    test.use({ viewport: { width: viewport.width, height: viewport.height } });

    test("focus is on the named dialog on opening and after every arrow move", async ({ page }) => {
      await openFromTimeline(page);
      for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft", "ArrowLeft"]) {
        // The address changes a moment before the card does, so wait for the new name.
        const name = await page.getByRole("dialog").locator("h2").innerText();
        await page.keyboard.press(key);
        await expect(page.getByRole("dialog").locator("h2")).not.toHaveText(name);
        const dialog = page.getByRole("dialog");
        await expect(dialog).toBeFocused();
        await expect(dialog).toHaveAccessibleName(await dialog.locator("h2").innerText());
      }
      await expect(page).toHaveURL(/\/product\/iphone-17$/);
    });

    test("modified arrows are left to the browser", async ({ page }) => {
      await openFromTimeline(page);
      for (const modifier of ["Alt", "Control", "Meta", "Shift"]) {
        for (const arrow of ["ArrowLeft", "ArrowRight"]) {
          // Dispatched directly: a real Alt+Left would leave the page, which is the browser's own job.
          await page.getByRole("dialog").evaluate(
            (node, init) => node.dispatchEvent(new KeyboardEvent("keydown", { ...init, bubbles: true, cancelable: true })),
            { key: arrow, altKey: modifier === "Alt", ctrlKey: modifier === "Control", metaKey: modifier === "Meta", shiftKey: modifier === "Shift" },
          );
        }
      }
      await page.waitForTimeout(300);
      await expect(page).toHaveURL(/\/product\/iphone-17$/);
    });

    test("Tab and Shift+Tab stay inside the dialog, including where they wrap", async ({ page }) => {
      await openFromTimeline(page);
      await page.keyboard.press("Shift+Tab");
      expect(await focusInDialog(page)).toBe(true);
      await page.keyboard.press("Tab");
      await expect(page.locator(".close-button")).toBeFocused();
      await page.keyboard.press("Shift+Tab");
      expect(await focusInDialog(page)).toBe(true);
      await page.keyboard.press("Tab");
      await expect(page.locator(".close-button")).toBeFocused();
    });

    test("scroll keys move the text from the dialog and from Close", async ({ page }) => {
      await openFromTimeline(page);
      await page.keyboard.press("ArrowDown");
      await expect.poll(() => scrolled(page)).toBeGreaterThan(0);
      await page.keyboard.press("End");
      await expect.poll(() => scrolled(page)).toBeGreaterThan(200);
      await page.keyboard.press("Home");
      await expect.poll(() => scrolled(page)).toBe(0);
      await page.keyboard.press("Space");
      await expect.poll(() => scrolled(page)).toBeGreaterThan(100);
      await page.keyboard.press("Home");
      await page.keyboard.press("Tab");
      await page.keyboard.press("PageDown");
      await expect.poll(() => scrolled(page)).toBeGreaterThan(100);
      await expect(page).toHaveURL(/\/product\/iphone-17$/);
    });

    test("Escape returns focus and scroll to the link that opened it", async ({ page }) => {
      for (const [url, selector] of [
        ["/timeline", 'a[href="/product/iphone-17"]'],
        ["/news/2027-01-01-buy-now-or-wait-january", "a.card-link[href^='/product/']"],
      ]) {
        await page.goto(url);
        const link = page.locator(selector).first();
        await link.evaluate((node) =>
          window.scrollTo({ top: node.getBoundingClientRect().top + window.scrollY - 200, behavior: "instant" }),
        );
        await link.evaluate((node) => node.focus({ preventScroll: true }));
        const scroll = await page.evaluate(() => window.scrollY);
        await page.keyboard.press("Enter");
        await expect(page.getByRole("dialog")).toBeFocused();
        const name = await page.getByRole("dialog").locator("h2").innerText();
        await page.keyboard.press("ArrowRight");
        await expect(page.getByRole("dialog").locator("h2")).not.toHaveText(name);
        await expect(page.getByRole("dialog")).toBeFocused();
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).toHaveCount(0);
        await expect(link).toBeFocused();
        expect(await page.evaluate(() => window.scrollY)).toBe(scroll);
      }
    });
  });
}
