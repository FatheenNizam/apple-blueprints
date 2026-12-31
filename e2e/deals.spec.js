import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

const viewports = [
  { name: "mobile", width: 390, height: 844, columns: 1 },
  { name: "tablet", width: 900, height: 1100, columns: 2 },
  { name: "laptop", width: 1100, height: 1100, columns: 3 },
  { name: "desktop", width: 1440, height: 1100, columns: 4 },
];

async function expectNoHorizontalOverflow(page) {
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  expect(results.violations, JSON.stringify(results.violations, null, 2)).toEqual([]);
}

function collectPageErrors(page) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  return errors;
}

async function waitForDeals(page) {
  await expect(page.getByRole("heading", { name: "Deals" })).toBeVisible();
  await expect(page.locator(".deals-card:has(.deals-reference-price)").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test("deals page lists verified offers, filters, and product modal links", async ({ page }) => {
  const errors = collectPageErrors(page);
  const contentfulRequests = [];
  page.on("request", (request) => {
    if (request.url().includes("cdn.contentful.com")) {
      contentfulRequests.push(request.url());
    }
  });

  await page.setViewportSize({ width: 1440, height: 1100 });
  await page.goto("/deals");
  await waitForDeals(page);
  await expect(page.getByText("See verified Apple deals with the current price")).toBeVisible();
  const tabs = page.getByRole("group", { name: "Product line" });
  await expect(tabs.getByRole("button", { name: "All", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("searchbox", { name: "Search deals by product name" })).toBeVisible();
  const firstCard = page.locator(".deals-card:has(.deals-reference-price)").first();
  await expect(firstCard.locator(".deals-current-amount")).toHaveText(/^\$[0-9,.]+$/);
  await expect(firstCard.locator(".deals-current-price")).not.toContainText("USD");
  await expect(firstCard.locator("del.deals-reference-price")).toBeVisible();
  await expect(firstCard.locator(".deals-reference-price .visually-hidden")).toHaveText(
    /^Original price \$[0-9,.]+$/,
  );
  await expect(firstCard.locator(".deals-reference-price [aria-hidden='true']")).toHaveText(/^\$[0-9,.]+$/);
  await expect(firstCard.locator(".deals-card-price")).not.toContainText("USD");
  await expect(firstCard.locator(".deals-reference-price")).not.toContainText("Was");
  await expect(firstCard.locator(".deals-card-price .deals-savings-badge")).toHaveText(/^Save \$[0-9,.]+$/);
  await expect(firstCard.locator(".deals-savings-badge")).not.toContainText("%");
  await expect(firstCard.locator(".deals-card-config")).not.toContainText(/^[^-]+ - /);
  const currentPriceBox = await firstCard.locator(".deals-current-price").boundingBox();
  const originalPriceBox = await firstCard.locator(".deals-reference-price").boundingBox();
  const savingsBox = await firstCard.locator(".deals-savings-badge").boundingBox();
  const currentToOriginalGap = originalPriceBox.x - (currentPriceBox.x + currentPriceBox.width);
  const originalToSavingsGap = savingsBox.x - (originalPriceBox.x + originalPriceBox.width);
  expect(currentToOriginalGap).toBeGreaterThanOrEqual(5.5);
  expect(currentToOriginalGap).toBeLessThanOrEqual(6.5);
  expect(originalToSavingsGap).toBeGreaterThanOrEqual(9.5);
  expect(originalToSavingsGap).toBeLessThanOrEqual(10.5);
  expect(Math.abs(currentPriceBox.y - originalPriceBox.y)).toBeLessThanOrEqual(8);
  expect(Math.abs(originalPriceBox.y - savingsBox.y)).toBeLessThanOrEqual(8);
  await expect(page.locator(".deals-card:has(.deals-reference-price)").first().locator(".deals-retailer svg")).toHaveCount(0);
  await expect(page.locator(".deals-card:has(.deals-reference-price)").first().locator(".deals-retailer")).toContainText("Apple Certified Refurbished");
  await expect(page.locator(".deals-card:has(.deals-reference-price)").first().locator(".deals-condition-pill")).toHaveCount(0);
  await expect(page.locator(".deals-card .product-availability-pills")).toHaveCount(0);
  await expect(page.locator(".deals-card .verdict-pill")).toHaveCount(0);
  await expect(page.locator(".deals-card .deals-guidance")).toHaveCount(0);
  const dealCta = page.getByRole("link", { name: /View deal at Apple/ }).first();
  await expect(dealCta).toHaveAttribute("rel", "noopener noreferrer");
  await expect(dealCta.locator(".external-link-icon")).toBeVisible();
  const dealIconBox = await dealCta.locator(".external-link-icon").boundingBox();
  expect(dealIconBox.width).toBeGreaterThanOrEqual(14.5);
  expect(dealIconBox.height).toBeGreaterThanOrEqual(14.5);
  await expect(dealCta.locator(".external-link-icon")).toHaveCSS("stroke-width", "1.75px");
  await page.evaluate(() => {
    window.__dealOutboundClicks = [];
    window.gtag = (...args) => window.__dealOutboundClicks.push(args);
  });
  const popupPromise = page.waitForEvent("popup");
  await dealCta.click();
  const popup = await popupPromise;
  await popup.close();
  const tracked = await page.evaluate(() => window.__dealOutboundClicks);
  expect(tracked[0]?.[0]).toBe("event");
  expect(tracked[0]?.[1]).toBe("deal_outbound_click");
  expect(tracked[0]?.[2]?.retailer_id).toBe("apple-refurbished-us");
  await expect(firstCard.locator(".deals-card-footer .deals-verified")).toContainText(/Verified \d+[mhd] ago/);
  const compareBox = await firstCard.getByRole("link", { name: "Compare" }).boundingBox();
  const verifiedBox = await firstCard.locator(".deals-verified").boundingBox();
  expect(verifiedBox.x).toBeGreaterThan(compareBox.x + compareBox.width);
  const imageBox = await firstCard.locator(".deals-card-image").boundingBox();
  expect(imageBox.height).toBeGreaterThanOrEqual(140);

  // One card per model, with every option one click away.
  const names = await page.locator(".deals-grid").first().locator(".deals-card-name").allTextContents();
  expect(new Set(names).size).toBe(names.length);
  const optionsButton = page.locator(".deals-options-button").first();
  await optionsButton.click();
  const options = page.locator("dialog.deals-options");
  await expect(options).toBeVisible();
  const total = Number((await optionsButton.textContent()).match(/\d+/)[0]);
  await expect(options.locator("li")).toHaveCount(total);
  await expect(options.locator(".deals-options-photo img")).toHaveCount(total);
  await expectNoAxeViolations(page);
  await page.keyboard.press("Escape");
  await expect(options).toHaveCount(0);

  const search = page.getByRole("searchbox", { name: "Search deals by product name" });
  await search.fill("studio display");
  await expect(page).toHaveURL(/q=studio/);
  await expect(page.locator(".deals-grid").first().locator(".deals-card-name").first()).toContainText("Studio");
  await expect(page.locator(".deals-best")).toHaveCount(0);
  await page.getByRole("button", { name: "Clear search" }).click();
  await expect(page.locator(".deals-best")).toBeVisible();

  await tabs.getByRole("button", { name: "Mac", exact: true }).click();
  await expect(page).toHaveURL(/category=mac/);
  await expect(page.locator(".deals-card:has(.deals-reference-price)").first()).toBeVisible();

  // Anywhere on the card that is not a control opens our product details, without leaving the site.
  const card = page.locator(".deals-card:has(.deals-reference-price)").first();
  for (const part of [".deals-card-image", ".deals-card-name", ".deals-card-price", ".deals-card-meta"]) {
    await card.locator(part).click({ force: true });
    await expect(page).toHaveURL(/\/deals\/product\//);
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page).toHaveURL(/\/deals\?/);
  }

  // A "Best discounts" tile follows the same rule: the tile stays on the site, its button goes to the store.
  await page.goto("/deals");
  const tile = page.locator(".deals-best .home-tile").first();
  await expect(tile.locator("a.deals-best-link")).toHaveAttribute("target", "_blank");
  await tile.locator(".home-tile-image").click({ force: true });
  await expect(page).toHaveURL(/\/deals\/product\//);
  await page.keyboard.press("Escape");

  await page.goto("/deals?category=vision");
  await expect(page.getByText("No deals match these filters.")).toBeVisible();
  await expect(page.locator(".deals-card")).toHaveCount(0);

  expect(contentfulRequests).toEqual([]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("wide desktop deals grid uses four columns at 1280px", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/deals");
  await waitForDeals(page);
  const columns = await page.locator(".deals-grid").first().evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
  expect(columns).toBe(4);
  await expect(page.locator(".deals-grid").first().locator(".deals-card").nth(columns)).toBeVisible();
  const priceRows = await page.locator(".deals-card:has(.deals-reference-price)").evaluateAll((cards) =>
    cards.map((card) => {
      const current = card.querySelector(".deals-current-price").getBoundingClientRect();
      const original = card.querySelector(".deals-reference-price").getBoundingClientRect();
      const savings = card.querySelector(".deals-savings-badge").getBoundingClientRect();
      return {
        current: card.querySelector(".deals-current-amount").textContent.trim(),
        original: card.querySelector(".deals-reference-price [aria-hidden='true']").textContent.trim(),
        savings: card.querySelector(".deals-savings-badge").textContent.trim(),
        currentToOriginalGap: original.left - current.right,
        originalToSavingsGap: savings.left - original.right,
        sameLine: Math.abs(current.top - original.top) <= 8 && Math.abs(original.top - savings.top) <= 8,
      };
    }),
  );
  const fourDigitRow = priceRows.find((row) => /^\$\d,\d{3}$/.test(row.current) && /^\$\d,\d{3}$/.test(row.original));
  expect(fourDigitRow).toBeTruthy();
  expect(priceRows.every((row) => row.sameLine)).toBe(true);
  expect(priceRows.every((row) => row.currentToOriginalGap >= 5.5 && row.currentToOriginalGap <= 6.5)).toBe(true);
  expect(priceRows.every((row) => row.originalToSavingsGap >= 9.5 && row.originalToSavingsGap <= 10.5)).toBe(true);
  const rowAlignment = await page.locator(".deals-grid").first().locator(".deals-card").evaluateAll((cards, columnCount) => {
    const rows = [];
    for (let index = 0; index < cards.length; index += columnCount) {
      const row = cards.slice(index, index + columnCount);
      if (row.length < 2) continue;
      const tops = (selector) => row.map((card) => Math.round(card.querySelector(selector).getBoundingClientRect().top));
      const spread = (values) => Math.max(...values) - Math.min(...values);
      rows.push({
        price: spread(tops(".deals-card-price")),
        retailer: spread(tops(".deals-card-meta")),
        cta: spread(tops(".deals-cta")),
        footer: spread(tops(".deals-card-footer")),
      });
    }
    return rows;
  }, columns);
  for (const row of rowAlignment) {
    expect(row.price).toBe(0);
    expect(row.retailer).toBe(0);
    expect(row.cta).toBe(0);
    expect(row.footer).toBe(0);
  }
  await expectNoHorizontalOverflow(page);
});

test("trailing slash deals route preserves query and hash", async ({ page }) => {
  await page.goto("/deals/?tab=all#deals");
  await expect(page).toHaveURL(/\/deals\?tab=all#deals/);
  await waitForDeals(page);
});

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`deals ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("layout, overflow, WCAG AA, and screenshots", async ({ page }) => {
        const errors = collectPageErrors(page);
        const contentfulRequests = [];
        page.on("request", (request) => {
          if (request.url().includes("cdn.contentful.com")) {
            contentfulRequests.push(request.url());
          }
        });

        await page.goto("/deals");
        await waitForDeals(page);
        const card = page.locator(".deals-card:has(.deals-reference-price)").first();
        await expect(card.locator("del.deals-reference-price")).toBeVisible();
        await expect(card.locator(".deals-card-price")).not.toContainText("USD");
        await expect(card.locator(".deals-card-price .deals-savings-badge")).toBeVisible();
        await expect(card.locator(".deals-card-footer .deals-verified")).toBeVisible();
        await expect(card.getByRole("link", { name: /View deal at Apple/ })).toBeVisible();
        const priceRow = await card.locator(".deals-card-price").boundingBox();
        const cardBox = await card.boundingBox();
        const currentPriceBox = await card.locator(".deals-current-price").boundingBox();
        const originalPriceBox = await card.locator(".deals-reference-price").boundingBox();
        const savingsBox = await card.locator(".deals-savings-badge").boundingBox();
        expect(priceRow.x + priceRow.width).toBeLessThanOrEqual(cardBox.x + cardBox.width + 1);
        expect(originalPriceBox.x - (currentPriceBox.x + currentPriceBox.width)).toBeGreaterThanOrEqual(5.5);
        expect(originalPriceBox.x - (currentPriceBox.x + currentPriceBox.width)).toBeLessThanOrEqual(6.5);
        expect(savingsBox.x - (originalPriceBox.x + originalPriceBox.width)).toBeGreaterThanOrEqual(9.5);
        expect(savingsBox.x - (originalPriceBox.x + originalPriceBox.width)).toBeLessThanOrEqual(10.5);
        expect(Math.abs(currentPriceBox.y - originalPriceBox.y)).toBeLessThanOrEqual(8);
        expect(Math.abs(originalPriceBox.y - savingsBox.y)).toBeLessThanOrEqual(8);
        const columns = await page.locator(".deals-grid").first().evaluate((grid) => getComputedStyle(grid).gridTemplateColumns.split(" ").length);
        expect(columns).toBe(viewport.columns);
        await expect(page.locator(".deals-grid").first().locator(".deals-card").nth(columns)).toBeVisible();
        const rowAlignment = await page.locator(".deals-grid").first().locator(".deals-card").evaluateAll((cards, columnCount) => {
          const rows = [];
          for (let index = 0; index < cards.length; index += columnCount) {
            const row = cards.slice(index, index + columnCount);
            if (row.length < 2) continue;
            const tops = (selector) => row.map((card) => Math.round(card.querySelector(selector).getBoundingClientRect().top));
            const spread = (values) => Math.max(...values) - Math.min(...values);
            rows.push({
              price: spread(tops(".deals-card-price")),
              retailer: spread(tops(".deals-card-meta")),
              cta: spread(tops(".deals-cta")),
              footer: spread(tops(".deals-card-footer")),
            });
          }
          return rows;
        }, columns);
        for (const row of rowAlignment) {
          const maxSpread = viewport.columns === 4 ? 0 : 2;
          expect(row.price).toBeLessThanOrEqual(maxSpread);
          expect(row.retailer).toBeLessThanOrEqual(maxSpread);
          expect(row.cta).toBeLessThanOrEqual(maxSpread);
          expect(row.footer).toBeLessThanOrEqual(maxSpread);
        }
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
        expect(contentfulRequests).toEqual([]);
        expect(errors, errors.join("\n")).toEqual([]);

        await page.screenshot({
          path: `${ARTIFACTS}/deals-${viewport.name}-${colorScheme}.png`,
          fullPage: false,
        });
        await page.locator(".deals-grid").first().screenshot({
          path: `${ARTIFACTS}/deals-grid-${viewport.name}-${colorScheme}.png`,
        });
      });
    });
  }
}

test("the options window keeps its name and Close above the list while it scrolls", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/deals");
  const buttons = page.locator(".deals-options-button");
  await buttons.first().waitFor();
  const counts = (await buttons.allTextContents()).map((text) => Number(text.match(/\d+/)[0]));
  await buttons.nth(counts.indexOf(Math.max(...counts))).click();
  const options = page.locator("dialog.deals-options");
  await expect(options.locator("li").first()).toBeVisible();
  const result = await options.evaluate(async (dialog) => {
    const head = dialog.querySelector(".deals-options-head");
    const list = dialog.querySelector("ul");
    let positions = 0;
    let covered = 0;
    for (let top = 0; top <= dialog.scrollHeight - dialog.clientHeight; top += 40) {
      dialog.scrollTop = top;
      positions += 1;
      const box = head.getBoundingClientRect();
      // The window's full width at the heading's height, so nothing shows beside it either.
      const left = dialog.getBoundingClientRect().left + dialog.clientLeft;
      for (let y = box.top + 2; y < box.bottom - 2; y += 4) {
        for (let x = left + 2; x < left + dialog.clientWidth - 2; x += 3) {
          if (list.contains(document.elementFromPoint(x, y))) covered += 1;
        }
      }
    }
    return { positions, covered };
  });
  expect(result.positions).toBeGreaterThan(1);
  expect(result.covered).toBe(0);
});
