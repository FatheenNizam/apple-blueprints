import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { JOKES } from "../src/jokes.js";

const typedText = (page) =>
  page.locator(".home-chat-bubble > span:first-child").evaluateAll((spans) => spans.map((span) => span.textContent));

for (const [width, height] of [
  [1280, 720],
  [320, 640],
]) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`hero chat ${width}px ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme });

      test("types a joke, then fades into the heading without moving the page", async ({ page }) => {
        for (let index = 0; index < JOKES.length; index += 1) {
          await page.addInitScript((value) => (Math.random = () => value), (index + 0.5) / JOKES.length);
          await page.goto("/");
          const heading = page.locator("#home-title");
          const before = await heading.boundingBox();
          await expect(heading).toHaveCSS("opacity", "0");
          await expect.poll(() => typedText(page), { timeout: 4000 }).toEqual(JOKES[index]);
          await expect(heading).toHaveCSS("opacity", "1", { timeout: 2500 });
          await expect(page.locator(".home-chat")).toBeHidden();
          expect(await heading.boundingBox()).toEqual(before);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        }
        const results = await new AxeBuilder({ page }).include(".home-hero").analyze();
        expect(results.violations.map((violation) => violation.id)).toEqual([]);
      });
    });
  }
}

test("people who turn motion off see the heading straight away", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#home-title")).toHaveCSS("opacity", "1");
  await expect(page.locator(".home-chat")).toBeHidden();
});

test("coming back to the homepage does not type it again", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".home-chat")).toBeHidden({ timeout: 7000 });
  await page.locator(".home-actions").getByRole("link", { name: "Buyer's Guide" }).click();
  await page.goBack();
  await expect(page.locator(".home-headline")).toHaveClass(/is-done/);
  await expect(page.locator(".home-chat")).toBeHidden({ timeout: 100 });
});
