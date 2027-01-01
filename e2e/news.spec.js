import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const FIRST = "Buy now or wait? Apple's lineup this December";

for (const colorScheme of ["light", "dark"]) {
  test(`News is readable and fits a phone screen in ${colorScheme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 800 });
      for (const [path, heading] of [
        ["/news", "What's new"],
        ["/news/2026-12-26-buy-now-or-wait-december", FIRST],
        ["/news/2026-12-26-refurbished-deals", "Refurbished Apple deals this week: December 26"],
        ["/news/2026-12-26-coming-soon", "What Apple is rumored to release next"],
        ["/news/2026-12-26-apple-by-budget", "What to buy from Apple under $200, $500 and $1,000"],
      ]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 2, name: heading })).toBeVisible();
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
        const { violations } = await new AxeBuilder({ page }).include(".news-page").analyze();
        expect(violations.map((violation) => violation.id)).toEqual([]);
        // With the features opened, every write-up still fits.
        await page.locator(".news-item details").evaluateAll((all) => all.forEach((details) => (details.open = true)));
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
        // Product pictures stay inside their coloured boxes, and words inside their buttons.
        const spilled = await page.locator(".news-block").evaluateAll((blocks) =>
          blocks.filter((block) =>
            [...block.querySelectorAll("a")].some((a) => a.getBoundingClientRect().bottom > block.getBoundingClientRect().bottom),
          ).length,
        );
        expect(spilled, path).toBe(0);
      }
    }
  });
}

test("News is reached from the footer, and an article leads to a product and back", async ({ page }) => {
  await page.goto("/");
  await page.locator("#footer").getByRole("link", { name: "News", exact: true }).click();
  await page.locator(".news-page").getByRole("link", { name: FIRST }).click();
  await expect(page).toHaveURL(/\/news\/2026-12-26-buy-now-or-wait-december$/);
  await expect(page).toHaveTitle(`${FIRST} | Apple Blueprints`);

  // Every picture on the article loads, and so does the one used for sharing.
  const images = page.locator(".news-page img");
  expect(await images.count()).toBeGreaterThan(10);

  // The TL;DR sits under the main picture, its labels jump to their part, and the story says the rest.
  const tldr = page.getByRole("region", { name: "TL;DR" });
  const pictureBox = await page.locator(".news-lead").boundingBox();
  expect((await tldr.boundingBox()).y).toBeGreaterThan(pictureBox.y + pictureBox.height - 1);
  await tldr.getByRole("button", { name: "Good to buy:" }).click();
  await expect(page.getByRole("heading", { level: 3, name: "Good to buy" })).toBeInViewport();
  const macbook = page.locator(".news-item", { has: page.getByRole("heading", { name: "MacBook Neo", exact: true }) });
  await expect(macbook).toContainText(/From \$\d/);
  await expect(macbook).toContainText("ultra-affordable MacBook");
  await expect(macbook.getByText("A18 Pro chip", { exact: true })).toBeHidden();
  await macbook.locator("summary").click();
  await expect(macbook.getByText("A18 Pro chip", { exact: true })).toBeVisible();
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((node) => node.naturalWidth)).toBeGreaterThan(0);
  }
  const share = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect((await page.request.get(new URL(share).pathname)).headers()["content-type"]).toBe("image/jpeg");

  await macbook.getByRole("link", { name: "Full product details for MacBook Neo" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(page.getByRole("heading", { level: 2, name: FIRST })).toBeVisible();
});

test("Buy or Wait offers Amazon under Good to buy only, with the disclosure", async ({ page, context }) => {
  await context.route(/amazon\.com/, (route) => route.fulfill({ contentType: "text/html", body: "Amazon" }));
  await page.goto("/news/2026-12-26-buy-now-or-wait-december");
  const buttons = page.locator(".news-tile-amazon");
  await expect(buttons.first()).toBeVisible();
  expect(await page.locator(".news-tone-buy .news-tile-amazon").count()).toBe(await buttons.count());
  for (const button of await buttons.all()) {
    await expect(button).toHaveAttribute("href", /^https:\/\/www\.amazon\.com\/.*tag=blueprints00-20/);
    await expect(button).toHaveAttribute("rel", /sponsored/);
  }
  await expect(page.locator(".news-block.news-tone-buy")).toContainText("As an Amazon Associate I earn from qualifying purchases.");

  await page.evaluate(() => {
    window.sent = [];
    window.gtag = (...args) => window.sent.push(args);
  });
  const [tab] = await Promise.all([context.waitForEvent("page"), buttons.first().click()]);
  await tab.close();
  const [, name, detail] = (await page.evaluate(() => window.sent))[0];
  expect([name, detail.placement]).toEqual(["amazon_outbound_click", "news"]);

  // Other articles stay as they were.
  for (const slug of ["apple-by-budget", "refurbished-deals", "coming-soon"]) {
    await page.goto(`/news/2026-12-26-${slug}`);
    await expect(page.getByRole("heading", { level: 2 }).first()).toBeVisible();
    await expect(page.locator(".news-tile-amazon")).toHaveCount(0);
  }
});

test("the What's New cards open from anywhere and say how old they are", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-27T12:00:00"));
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/news");
  const cards = page.locator(".news-list > li");
  // Buy or Wait leads when stories share a date. Newer stories can sit above that day's.
  const sameDay = cards.filter({ has: page.locator('time[datetime="2026-12-26"]') }).first();
  await expect(sameDay.getByRole("heading", { level: 3 })).toHaveText(FIRST);
  await expect(sameDay.locator(".news-meta > span").first()).toHaveText("Yesterday");
  await expect(sameDay.locator(".news-meta > span").nth(1)).toHaveText("Buying advice");

  // The picture, the date, the summary and the empty corner all open the article.
  for (const [part, position] of [
    [".news-banner", undefined],
    [".news-meta time", undefined],
    [".news-card-text > p:last-child", undefined],
    [null, "corner"],
  ]) {
    const card = cards.nth(1);
    const title = await card.getByRole("heading", { level: 3 }).innerText();
    const target = part ? card.locator(part) : card;
    // A plain mouse click doesn't scroll, so bring the spot into view first.
    await target.evaluate((node, block) => node.scrollIntoView({ block, behavior: "instant" }), part ? "center" : "end");
    const box = await target.boundingBox();
    await page.mouse.click(
      position === "corner" ? box.x + box.width - 24 : box.x + box.width / 2,
      position === "corner" ? box.y + box.height - 24 : box.y + box.height / 2,
    );
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    await page.goBack();
    await expect(cards.first()).toBeVisible();
  }
});

test("an article reads as a story, with a byline, sentences about its products and more stories", async ({ page }) => {
  await page.goto("/news/2026-12-26-buy-now-or-wait-december");
  const story = page.locator(".news-story");
  await expect(story.locator(".news-byline")).toContainText("By Apple Blueprints");
  await expect(story.locator(".news-byline time")).toHaveText("December 26, 2026");
  await expect(story.locator(".news-lead figcaption")).toContainText("MacBook Neo");
  const tldr = page.getByRole("region", { name: "TL;DR" });
  await expect(tldr).toContainText(/New models are rumored for [A-Z]\w+ \d{4}\./);
  await expect(tldr).toContainText(/from \$\d/);
  const more = page.getByRole("complementary", { name: "More stories" });
  // Up to four other stories.
  await expect(more.locator("li").nth(2)).toBeVisible();
  expect(await more.locator("li").count()).toBeLessThanOrEqual(4);
  await more.locator("li").first().click();
  // Another story opens. It can be a newer buying guide, so only this article's own address is ruled out.
  await expect(page).toHaveURL(/\/news\/(?!2026-12-26-buy-now-or-wait-december)[\w-]+$/);
  await expect(page.locator(".news-byline")).toBeVisible();
});

test("an article that does not exist says so", async ({ page }) => {
  await page.goto("/news/no-such-article");
  await expect(page.locator(".news-page")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: /not found/i })).toBeVisible();
});

test("News is in the top menu, on desktop and on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 800 });
  await page.goto("/timeline");
  const link = page.locator(".navbar-links").getByRole("link", { name: "News" });
  await link.click();
  await expect(page).toHaveURL(/\/news$/);
  await expect(link).toHaveAttribute("aria-current", "page");

  await page.setViewportSize({ width: 320, height: 700 });
  await page.getByRole("button", { name: "Menu" }).click();
  await expect(page.locator("#navbar-menu").getByRole("link", { name: "News" })).toHaveAttribute("aria-current", "page");
});

test("every product entry's picture and name open that product over the article", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/news");
  await expect(page.locator(".news-list h3 a").first()).toBeVisible();
  const stories = await page.locator(".news-list h3 a").evaluateAll((links) => links.map((a) => a.getAttribute("href")));
  let checked = 0;
  for (const path of stories) {
    await page.goto(path);
    await expect(page.locator(".news-story")).toBeVisible();
    for (const item of await page.locator(".news-item").all()) {
      const name = await item.locator("h4").innerText();
      const link = item.locator(".news-item-head").getByRole("link");
      // One link per head, named for the product, going where its full details link goes.
      await expect(link).toHaveCount(1);
      await expect(link).toHaveAccessibleName(name);
      expect(await link.getAttribute("href")).toBe(await item.locator(".news-item-link").getAttribute("href"));
      // The picture is part of that link.
      const picture = item.locator(".news-item-head img");
      if (await picture.count()) {
        await picture.evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
        const box = await picture.boundingBox();
        const hit = await page.evaluate(
          ([x, y]) => document.elementFromPoint(x, y)?.closest("a")?.getAttribute("href"),
          [box.x + box.width / 2, box.y + box.height / 2],
        );
        expect(hit, `${path}: ${name}`).toBe(await link.getAttribute("href"));
      }
      checked += 1;
    }
  }
  expect(checked).toBeGreaterThan(20);

  await page.goto("/news/2026-12-26-buy-now-or-wait-december");
  const item = page.locator(".news-item").first();
  const name = await item.locator("h4").innerText();
  const article = page.url();
  await item.locator("summary").click();
  await expect(item.locator("details")).toHaveJSProperty("open", true);
  expect(page.url()).toBe(article);
  await expect(page.getByRole("dialog")).toBeHidden();

  await item.locator(".news-item-head img").evaluate((node) => node.scrollIntoView({ block: "center", behavior: "instant" }));
  const box = await item.locator(".news-item-head img").boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page.getByRole("dialog")).toContainText(name);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(article);

  await item.getByRole("link", { name, exact: true }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toContainText(name);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(article);
});
