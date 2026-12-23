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
          // Fresh storage each time, so the stubbed random number picks the joke we expect.
          await page.addInitScript(
            (value) => {
              window.localStorage.clear();
              Math.random = () => value;
            },
            (index + 0.5) / JOKES.length,
          );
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

test("refreshing shows every joke once before any repeats", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const shown = [];
  for (let visit = 0; visit <= JOKES.length; visit += 1) {
    if (visit > 0) await page.reload();
    shown.push((await typedText(page))[0]);
  }
  const round = shown.slice(0, JOKES.length);
  expect([...round].sort()).toEqual(JOKES.map(([text]) => text).sort());
  expect(shown.at(-1)).not.toBe(round.at(-1));
});

test("visiting another page first does not use up a joke", async ({ page }) => {
  await page.goto("/explore");
  await expect(page.locator(".footer-brand-link")).toBeVisible();
  expect(await page.evaluate(() => window.localStorage.getItem("apple-blueprints-seen-jokes"))).toBeNull();
});
