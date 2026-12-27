import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const section = (page, id) => page.locator(`section[aria-labelledby="${id}"]`);
const scrollLeft = (row) => row.evaluate((node) => node.scrollLeft);
// Cards that are completely inside the row's visible area.
const inView = (row) =>
  row.evaluate((node) => {
    const box = node.getBoundingClientRect();
    return [...node.children].flatMap((item, index) => {
      const rect = item.getBoundingClientRect();
      return rect.left >= box.left - 1 && rect.right <= box.right + 1 ? [index] : [];
    });
  });

async function open(page) {
  await page.goto("/");
  await expect(section(page, "home-good").locator(".home-row li").first()).toBeVisible();
}

test.describe("home product rows on desktop", () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test("arrow buttons step through every card and stop at both ends", async ({ page }) => {
    await open(page);
    for (const id of ["home-good", "home-wait", "home-soon"]) {
      const root = section(page, id);
      const row = root.locator(".home-row");
      const total = await row.locator("li").count();
      expect(total).toBeLessThanOrEqual(10);
      const previous = root.getByRole("button", { name: /^Previous products/ });
      const next = root.getByRole("button", { name: /^Next products/ });
      if (total <= 4) {
        await expect(next).toHaveCount(0);
        continue;
      }
      await expect(previous).toHaveAttribute("aria-disabled", "true");
      const seen = new Set(await inView(row));
      for (let step = 0; step < 5 && (await next.getAttribute("aria-disabled")) !== "true"; step += 1) {
        const before = await scrollLeft(row);
        await next.click();
        await expect.poll(() => scrollLeft(row)).toBeGreaterThan(before);
        await page.waitForTimeout(700);
        (await inView(row)).forEach((index) => seen.add(index));
      }
      await expect(next).toHaveAttribute("aria-disabled", "true");
      await expect(previous).toHaveAttribute("aria-disabled", "false");
      expect(seen.size).toBe(total);
      for (let step = 0; step < 5 && (await previous.getAttribute("aria-disabled")) !== "true"; step += 1) {
        await previous.click({ force: true });
        await page.waitForTimeout(700);
      }
      await expect.poll(() => scrollLeft(row)).toBeLessThanOrEqual(1);
    }
  });

  test("cuts off the next card as a hint that the row scrolls", async ({ page }) => {
    await open(page);
    for (const width of [1280, 900, 390, 320]) {
      await page.setViewportSize({ width, height: 800 });
      const peek = await section(page, "home-good").locator(".home-row").evaluate((node) => {
        const edge = node.getBoundingClientRect().right;
        const card = [...node.children].map((item) => item.getBoundingClientRect()).find((box) => box.right > edge + 1);
        return card ? edge - card.left : 0;
      });
      expect(peek).toBeGreaterThan(30);
    }
  });

  test("opens the cut-off card on the first click", async ({ page }) => {
    await open(page);
    const card = section(page, "home-good").locator("a.home-tile").nth(4);
    await card.evaluate((node) => node.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" }));
    await section(page, "home-good").locator(".home-row").evaluate((node) => node.scrollTo({ left: 0, behavior: "instant" }));
    const box = await card.boundingBox();
    await page.mouse.click(box.x + 20, box.y + box.height / 2);
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("works from the keyboard without losing focus or hiding the focused card", async ({ page }) => {
    await open(page);
    const root = section(page, "home-good");
    const row = root.locator(".home-row");
    const next = root.getByRole("button", { name: /^Next products/ });
    await next.focus();
    for (const key of ["Enter", "Space", "Enter", "Enter"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(700);
    }
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await expect(next).toBeFocused();
    await root.locator("a.home-tile").first().focus();
    const total = await row.locator("li").count();
    for (let index = 0; index < total; index += 1) {
      await page.waitForTimeout(400);
      await expect(root.locator("a.home-tile").nth(index)).toBeFocused();
      expect(await inView(row)).toContain(index);
      await page.keyboard.press("Tab");
    }
  });

  test("never moves by itself, and keeps its place when a product pop-up closes", async ({ page }) => {
    await open(page);
    const root = section(page, "home-good");
    const row = root.locator(".home-row");
    await page.waitForTimeout(3000);
    expect(await scrollLeft(row)).toBeLessThanOrEqual(1);
    await root.getByRole("button", { name: /^Next products/ }).click();
    await page.waitForTimeout(800);
    const left = await scrollLeft(row);
    const card = (await inView(row))[1];
    await root.locator("a.home-tile").nth(card).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await scrollLeft(row)).toBe(left);
  });

  test("jumps without animation when reduced motion is on", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await open(page);
    const root = section(page, "home-good");
    await root.getByRole("button", { name: /^Next products/ }).click();
    const first = await scrollLeft(root.locator(".home-row"));
    await page.waitForTimeout(500);
    expect(first).toBeGreaterThan(0);
    expect(await scrollLeft(root.locator(".home-row"))).toBe(first);
  });
});

for (const width of [320, 390, 768]) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`home product rows at ${width}px ${colorScheme}`, () => {
      test.use({ viewport: { width, height: 800 }, colorScheme, hasTouch: true, isMobile: true });

      test("swipes, fits the screen and passes accessibility checks", async ({ page }) => {
        await open(page);
        const root = section(page, "home-good");
        const row = root.locator(".home-row");
        await row.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
        const box = await row.boundingBox();
        const session = await page.context().newCDPSession(page);
        const touch = (type, x) =>
          session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints: x === undefined ? [] : [{ x, y: box.y + box.height / 2 }],
          });
        const start = box.x + box.width - 30;
        await touch("touchStart", start);
        for (let step = 1; step <= 10; step += 1) {
          await touch("touchMove", start - step * 20);
          await page.waitForTimeout(20);
        }
        await touch("touchEnd");
        await expect.poll(() => scrollLeft(row)).toBeGreaterThan(0);
        const arrows = root.getByRole("button", { name: /products:/ });
        await expect(arrows).toHaveCount(width < 768 ? 0 : 2);
        if (width < 768) {
          const heading = await root.locator(".home-section-heading").boundingBox();
          const link = await root.locator(".home-section-link").boundingBox();
          expect(Math.abs(heading.x + heading.width - (link.x + link.width))).toBeLessThanOrEqual(1);
        }
        for (const button of await root.getByRole("button").all()) {
          const size = await button.boundingBox();
          expect(size.width).toBeGreaterThanOrEqual(44);
          expect(size.height).toBeGreaterThanOrEqual(44);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
        const clipped = await page.locator(".home-tile .verdict-pill").evaluateAll(
          (pills) => pills.filter((pill) => pill.getBoundingClientRect().right > pill.parentElement.getBoundingClientRect().right).length,
        );
        expect(clipped).toBe(0);
        const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
        expect(results.violations.map((violation) => `${violation.id}: ${violation.nodes[0].target}`)).toEqual([]);
        await root.screenshot({ path: `/opt/cursor/artifacts/home-rows-${width}-${colorScheme}.png` });
      });
    });
  }
}
