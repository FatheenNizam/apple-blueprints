import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { JOKES } from "../src/jokes.js";

const typedText = (page) =>
  page.locator(".home-chat-bubble > span:first-child").evaluateAll((spans) => spans.map((span) => span.textContent));
const box = (page, selector) => page.locator(selector).boundingBox();

for (const [width, height] of [
  [1280, 720],
  [1024, 700],
  [320, 640],
]) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`hero chat ${width}px ${colorScheme}`, () => {
      test.use({ viewport: { width, height }, colorScheme });
      const beside = width >= 1024;

      test("shows the heading at once and types each joke without moving the page", async ({ page }) => {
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
          await expect(heading).toHaveCSS("opacity", "1");
          const before = await heading.boundingBox();
          if (!beside) {
            // Hidden below the footer: nothing is typed until someone scrolls down to it.
            await expect(page.locator("#footer ~ .home-joke")).toHaveCount(1);
            await page.waitForTimeout(300);
            expect(await typedText(page)).toEqual(["", ""]);
            await page.locator(".home-joke").scrollIntoViewIfNeeded();
          }
          await expect.poll(() => typedText(page), { timeout: 6000 }).toEqual(JOKES[index]);
          if (beside) {
            await expect(page.locator(".home-chat-bubble.is-reply")).toBeVisible();
            const title = await box(page, "#home-title");
            const reply = await box(page, ".home-chat-bubble.is-reply");
            const sent = await box(page, ".home-chat-bubble.is-sent");
            expect(reply.x + reply.width).toBeLessThanOrEqual(title.x);
            expect(sent.x).toBeGreaterThanOrEqual(title.x + title.width);
            expect(title).toEqual(before);
            expect(sent.y).toBeLessThan(reply.y);
          }
          await expect(page.locator(".home-chat-bubble.is-sent")).toBeHidden();
          await expect(page.locator(".home-chat-bubble.is-reply")).toBeHidden();
          if (beside) expect(await heading.boundingBox()).toEqual(before);
          expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        }
        const results = await new AxeBuilder({ page }).include(beside ? ".home-hero" : ".home-joke").analyze();
        expect(results.violations.map((violation) => violation.id)).toEqual([]);
      });
    });
  }
}

test("people who turn motion off see only the heading", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(page.locator("#home-title")).toHaveCSS("opacity", "1");
  await expect(page.locator(".home-chat-bubble.is-sent")).toBeHidden();
});

test("coming back to the homepage does not type it again", async ({ page }) => {
  await page.goto("/");
  await expect.poll(async () => (await typedText(page)).join("").length).toBeGreaterThan(0);
  await expect(page.locator(".home-chat")).toHaveClass(/is-gone/, { timeout: 8000 });
  await page.locator(".home-actions").getByRole("link", { name: "Buyer's Guide" }).click();
  await expect(page.locator(".home-chat")).toHaveCount(0);
  await page.goBack();
  await expect(page.locator("#home-title")).toBeVisible();
  await expect(page.locator(".home-chat-bubble.is-sent")).toBeHidden({ timeout: 100 });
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
