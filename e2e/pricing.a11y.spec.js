import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";
import { splitChipName } from "../src/chipName.js";

const ARTIFACTS = "/opt/cursor/artifacts";

const PRODUCTS = [
  {
    slug: "mac-mini-m6-m5-pro",
    name: "Mac mini (M6 / M5 Pro)",
    price: "From $899",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "studio-display-xdr",
    name: "Studio Display XDR",
    price: "From $2,899",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-18-pro",
    name: "iPhone 18 Pro",
    price: "From $1,199",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "airpods-max-2",
    name: "AirPods Max 2",
    price: "From $549",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: "Released April 1, 2026",
  },
  {
    slug: "iphone-16",
    name: "iPhone 16",
    price: "From $829",
    availability: "current",
    availabilityLabel: "Available · Older gen",
    tone: "older-gen",
    status: "Released",
    heroDate: "Released September 20, 2024",
  },
  {
    slug: "iphone-17",
    name: "iPhone 17",
    price: "From $929",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "macbook-air-13-inch-m5",
    name: "MacBook Air 13-inch (M5)",
    price: "From $1,299",
    availability: "current",
    availabilityLabel: "Available · Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "macbook-pro-14-inch-m5-pro-m5-max",
    name: "MacBook Pro 14-inch (M5 Pro / M5 Max)",
    price: /^From \$[0-9,]+$/,
    availability: "current",
    availabilityLabel: "Available · Older gen",
    tone: "older-gen",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-14",
    name: "iPhone 14",
    price: "Launch price: $829",
    compactPrice: "Launched at $829",
    availability: "discontinued",
    availabilityLabel: "Discontinued",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-13",
    name: "iPhone 13",
    price: "Launch price: $829",
    availability: "discontinued",
    availabilityLabel: "Discontinued",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-18",
    name: "iPhone 18",
    price: null,
    availability: null,
    status: "Rumored",
    heroDate: "Expected Early 2027",
  },
];

async function assertNoPageOverflow(page) {
  const extra = await page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth - root.clientWidth;
  });
  expect(extra).toBeLessThanOrEqual(1);
}

async function assertNoAxeViolations(page) {
  const results = await new AxeBuilder({ page }).exclude("iframe").analyze();
  expect(results.violations).toEqual([]);
}

async function assertBadgeFits(locator) {
  const box = await locator.boundingBox();
  expect(box.height).toBeGreaterThan(0);
  expect(box.height).toBeLessThan(40);
  const overflow = await locator.evaluate((node) => node.scrollWidth - node.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
}

async function assertAvailabilityBadgeSingleLine(locator) {
  await assertBadgeFits(locator);
  const metrics = await locator.evaluate((node) => {
    const styles = getComputedStyle(node);
    return {
      whiteSpace: styles.whiteSpace,
      height: node.getBoundingClientRect().height,
    };
  });
  expect(metrics.whiteSpace).toBe("nowrap");
  expect(metrics.height).toBeLessThan(32);
}

function parseRgb(value) {
  const match = String(value).match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

function lin(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function luminance([red, green, blue]) {
  return 0.2126 * lin(red) + 0.7152 * lin(green) + 0.0722 * lin(blue);
}

function contrastRatio(foreground, background) {
  const lighter = Math.max(luminance(foreground), luminance(background));
  const darker = Math.min(luminance(foreground), luminance(background));
  return (lighter + 0.05) / (darker + 0.05);
}

async function assertBadgeContrast(locator) {
  const colors = await locator.evaluate((node) => {
    const styles = getComputedStyle(node);
    const dot = node.querySelector(".product-status-dot");
    return {
      color: styles.color,
      background: styles.backgroundColor,
      dot: dot ? getComputedStyle(dot).backgroundColor : null,
    };
  });
  const foreground = parseRgb(colors.color);
  const background = parseRgb(colors.background);
  expect(foreground).toBeTruthy();
  expect(background).toBeTruthy();
  expect(contrastRatio(foreground, background)).toBeGreaterThanOrEqual(4.5);
  if (colors.dot) {
    const dot = parseRgb(colors.dot);
    expect(dot).toBeTruthy();
    expect(contrastRatio(dot, background)).toBeGreaterThanOrEqual(3);
  }
  return colors;
}

async function assertPairedAvailabilityPills(scope, product, colorScheme) {
  const group = scope.locator(".product-availability-pills");
  const badges = scope.locator(".product-availability-badge");
  if (product.availability === "discontinued") {
    await expect(group).toHaveCount(1);
    await expect(badges).toHaveCount(1);
    await expect(badges).toContainText("Discontinued");
    await expect(badges.locator(".product-status-dot")).toHaveCount(0);
    await assertBadgeContrast(badges);
    await assertAvailabilityBadgeSingleLine(badges);
    return;
  }

  await expect(group).toHaveCount(1);
  await expect(badges).toHaveCount(2);
  await expect(badges.nth(0)).toContainText("Available");
  await expect(badges.nth(0)).toHaveClass(/is-current/);
  await expect(badges.nth(0).locator(".product-status-dot")).toBeVisible();
  await assertBadgeContrast(badges.nth(0));
  await assertAvailabilityBadgeSingleLine(badges.nth(0));

  if (product.tone === "older-gen") {
    await expect(badges.nth(1)).toContainText("Older gen");
    await expect(badges.nth(1)).toHaveClass(/is-older-gen/);
    await expect(badges.nth(1).locator(".product-status-dot")).toHaveCount(0);
  } else {
    await expect(badges.nth(1)).toContainText("Latest model");
    await expect(badges.nth(1)).toHaveClass(/is-latest/);
    await expect(badges.nth(1).locator(".product-status-dot")).toHaveCount(0);
  }
  await assertBadgeContrast(badges.nth(1));
  await assertAvailabilityBadgeSingleLine(badges.nth(1));

  const firstBox = await badges.nth(0).boundingBox();
  const secondBox = await badges.nth(1).boundingBox();
  expect(Math.abs(firstBox.y - secondBox.y)).toBeLessThan(2);
  expect(secondBox.x).toBeGreaterThan(firstBox.x + firstBox.width - 1);

  const availableDot = await badges
    .nth(0)
    .locator(".product-status-dot")
    .evaluate((node) => getComputedStyle(node).backgroundColor);
  const latestGreen = colorScheme === "dark" ? [147, 245, 165] : [15, 74, 33];
  expect(parseRgb(availableDot)).toEqual(latestGreen);
}

async function assertSingleRow(locator) {
  const count = await locator.count();
  expect(count).toBeGreaterThan(0);
  const spread = await locator.evaluateAll((nodes) => {
    const tops = nodes.map((node) => node.getBoundingClientRect().top);
    return Math.max(...tops) - Math.min(...tops);
  });
  expect(spread).toBeLessThan(2);
}

async function waitForCatalog(page) {
  await page.locator('a[href="/product/mac-mini-m6-m5-pro"]').waitFor();
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

for (const colorScheme of ["light", "dark"]) {
  for (const viewport of [
    { name: "mobile", width: 390, height: 844 },
    { name: "desktop", width: 1440, height: 1100 },
  ]) {
    test(`${viewport.name} ${colorScheme} timeline, buyer's guide, and product profiles`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto("/timeline");
      await waitForCatalog(page);
      await assertNoPageOverflow(page);
      await assertNoAxeViolations(page);

      const timeline = page.locator("#product-timeline");
      await expect(
        timeline.locator(".product-starting-price, .product-availability-badge, .buy-guide-price"),
      ).toHaveCount(0);
      await expect(timeline.getByText(/From \$|Launched at \$|Launch price:/)).toHaveCount(0);

      const macMini = page.locator('a[href="/product/mac-mini-m6-m5-pro"]');
      await expect(macMini).toBeVisible();
      await expect(macMini).toHaveAttribute("aria-label", "Mac mini (M6 / M5 Pro), Available · Latest model");
      await expect(page.locator('a[href="/product/iphone-16"]')).toHaveAttribute(
        "aria-label",
        "iPhone 16, Available · Older gen",
      );

      const rumored = page.locator('a[href="/product/iphone-18"]');
      await expect(rumored).toBeVisible();
      await expect(rumored).toHaveAttribute("aria-label", "iPhone 18, Rumored");

      await expect(page.locator('a[href="/product/iphone-14"]')).toBeVisible();
      await expect(page.getByRole("list", { name: "Product status key" })).toHaveCount(0);
      await expect(page.locator(".catalog-view-toggle")).toHaveCount(0);

      if (viewport.name === "desktop" && colorScheme === "light") {
        await page.screenshot({ path: `${ARTIFACTS}/timeline-desktop-light.png` });
      }
      if (viewport.name === "mobile" && colorScheme === "dark") {
        await page.screenshot({ path: `${ARTIFACTS}/timeline-mobile-dark.png` });
      }

      await page.getByRole("button", { name: /^Filters/ }).click();
      const statusPills = page.getByRole("group", { name: "Status" }).getByRole("button");
      const availabilityPills = page.getByRole("group", { name: "Availability" }).getByRole("button");
      await expect(statusPills).toHaveCount(3);
      await expect(availabilityPills).toHaveCount(2);
      await assertSingleRow(statusPills);
      await assertSingleRow(availabilityPills);
      await assertNoPageOverflow(page);

      if (viewport.name === "mobile" && colorScheme === "light") {
        await page.screenshot({ path: `${ARTIFACTS}/filters-mobile-light.png` });
      }
      if (viewport.name === "desktop" && colorScheme === "dark") {
        await page.screenshot({ path: `${ARTIFACTS}/filters-desktop-dark.png` });
      }

      const availablePill = page
        .getByRole("group", { name: "Availability" })
        .getByRole("button", { name: "Available" });
      await assertBadgeFits(availablePill);
      await availablePill.click();
      await expect(page).toHaveURL("/timeline");
      await page.getByRole("button", { name: /Show \d+ products/ }).click();
      await expect(page.locator('a[href="/product/iphone-18"]')).toHaveCount(0);
      await expect(page.locator('a[href="/product/mac-mini-m6-m5-pro"]')).toBeVisible();
      await expect(page.locator('a[href="/product/iphone-14"]')).toHaveCount(0);

      await page.goto("/buyers-guide");
      await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
      await assertNoPageOverflow(page);
      await assertNoAxeViolations(page);
      const guideRow = page.locator(".buy-guide-row", { hasText: "Mac mini (M6 / M5 Pro)" });
      await expect(guideRow.getByText("From $899")).toBeVisible();
      await expect(guideRow.locator(".verdict-pill")).toBeVisible();
      await expect(guideRow.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
      await expect(guideRow.getByText("Available", { exact: true })).toHaveCount(0);
      await expect(guideRow.getByText("Latest model", { exact: true })).toHaveCount(0);
      const priceBox = await guideRow.locator(".buy-guide-price").boundingBox();
      const pillBox = await guideRow.locator(".verdict-pill").boundingBox();
      const modelBox = await guideRow.locator(".buy-guide-model").boundingBox();
      const rowBox = await guideRow.boundingBox();
      expect(priceBox.x).toBeGreaterThanOrEqual(rowBox.x - 1);
      expect(pillBox.x + pillBox.width).toBeLessThanOrEqual(rowBox.x + rowBox.width + 1);
      // The price sits under the name; the verdict badge is in the top right corner.
      expect(priceBox.y).toBeGreaterThanOrEqual(modelBox.y + modelBox.height - 1);
      expect(pillBox.y).toBeLessThan(priceBox.y);
      expect(pillBox.x).toBeGreaterThan(modelBox.x + modelBox.width - 1);
      expect(rowBox.x + rowBox.width - (pillBox.x + pillBox.width)).toBeLessThan(20);

      if (viewport.name === "desktop" && colorScheme === "light") {
        await guideRow.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${ARTIFACTS}/buyers-guide-desktop-light.png` });
      }
      if (viewport.name === "mobile" && colorScheme === "dark") {
        await guideRow.scrollIntoViewIfNeeded();
        await page.screenshot({ path: `${ARTIFACTS}/buyers-guide-mobile-dark.png` });
      }

      for (const product of PRODUCTS) {
        await page.goto(`/product/${product.slug}`);
        const dialog = page.getByRole("dialog");
        await expect(dialog.getByRole("heading", { name: splitChipName(product.name).name, exact: true })).toBeVisible();
        const heroMeta = dialog.locator(".product-hero-meta");
        const statusPills = heroMeta.locator(".product-status-label");
        const availabilityPills = heroMeta.locator(".product-availability-badge");

        if (product.price) {
          await expect(dialog.getByText(product.price).first()).toBeVisible();
          await expect(dialog.getByText(/carrier activation/i)).toHaveCount(0);
          await expect(dialog.locator(".product-facts-table").getByText(/Carrier activation/i)).toHaveCount(0);
          if (product.availability === "current") {
            await expect(dialog.getByText(/Launch price:/i)).toHaveCount(0);
            await expect(dialog.locator(".product-hero-price")).toHaveCount(1);
            await expect(dialog.locator(".product-hero-price")).toHaveText(product.price);
            await expect(dialog.locator(".product-facts-table tr", { hasText: "Starting price" })).toHaveCount(1);
            await expect(dialog.locator(".product-facts-table").getByText(/Launch price/i)).toHaveCount(0);
          }
          if (product.availability === "discontinued") {
            await expect(dialog.locator(".product-hero-price")).toHaveCount(1);
            await expect(dialog.locator(".product-hero-price")).toHaveText(product.price);
            await expect(dialog.locator(".product-facts-table tr", { hasText: "Launch price" })).toHaveCount(1);
          }
          await expect(statusPills).toHaveCount(0);
          await assertPairedAvailabilityPills(heroMeta, product, colorScheme);
          await expect(dialog.locator(".product-facts-table")).toContainText(product.availabilityLabel);
          const metaBox = await heroMeta.boundingBox();
          const badgeBox = await (
            product.availability === "current" ? heroMeta.locator(".product-availability-pills") : availabilityPills
          ).boundingBox();
          expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(metaBox.y + metaBox.height + 1);
        } else {
          await expect(dialog.locator(".product-hero").getByText(/From \$|Launch price:|Launched at \$/)).toHaveCount(
            0,
          );
          await expect(
            dialog.locator(".product-facts-table").getByText(/From \$|Launch price|Launched at \$/),
          ).toHaveCount(0);
          await expect(dialog.getByText(/carrier activation/i)).toHaveCount(0);
          await expect(availabilityPills).toHaveCount(0);
          await expect(statusPills).toHaveCount(1);
          await expect(statusPills).toContainText(product.status);
          await expect(statusPills.locator(".product-status-dot")).toBeVisible();
        }

        const media = dialog.locator(".product-hero-media");
        if ((await media.count()) > 0) {
          const box = await media.boundingBox();
          // Phones use a smaller picture so more of the popup fits on screen.
          expect(box.height).toBeGreaterThan(viewport.width <= 767 ? 110 : 150);
          expect(box.height).toBeLessThan(viewport.width <= 767 ? 140 : 180);
          expect(box.width).toBeLessThanOrEqual(242);
          expect(box.width).toBeGreaterThan(120);
        }

        const facts = dialog.locator(".product-hero-facts");
        if ((await facts.count()) > 0) {
          const factsBox = await facts.boundingBox();
          expect(factsBox.x).toBeGreaterThanOrEqual(-1);
          expect(factsBox.x + factsBox.width).toBeLessThanOrEqual(viewport.width + 1);
        }

        const heroDate = dialog.locator(".product-hero-date");
        await expect(heroDate).toBeVisible();
        await expect(heroDate).toHaveText(product.heroDate);
        const metaBox = await heroMeta.boundingBox();
        expect(metaBox.x).toBeGreaterThanOrEqual(-1);
        expect(metaBox.x + metaBox.width).toBeLessThanOrEqual(viewport.width + 1);
        await expect(dialog.getByRole("button", { name: "Copy link" })).toBeVisible();
        await expect(dialog.locator("#suggest-button")).toBeVisible();

        await assertNoPageOverflow(page);
        await assertNoAxeViolations(page);
      }
    });
  }
}

for (const width of [375, 430]) {
  test(`product profile hero stays aligned at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    for (const slug of ["mac-mini-m6-m5-pro", "iphone-16", "iphone-14", "iphone-18", "studio-display-xdr"]) {
      await page.goto(`/product/${slug}`);
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await assertNoPageOverflow(page);
      const hero = dialog.locator(".product-description");
      const heroBox = await hero.boundingBox();
      expect(heroBox.x).toBeGreaterThanOrEqual(0);
      expect(heroBox.x + heroBox.width).toBeLessThanOrEqual(width + 1);
      const badges = dialog.locator(".product-availability-badge");
      if ((await badges.count()) > 0) {
        const count = await badges.count();
        for (let index = 0; index < count; index += 1) {
          await assertAvailabilityBadgeSingleLine(badges.nth(index));
        }
        const label = (await dialog.locator(".product-hero-meta").innerText()).replace(/\s+/g, " ").trim();
        expect(label).toMatch(/Available|Discontinued/);
        if (count === 2) {
          expect(label).toMatch(/Latest model|Older gen/);
        }
      }
      const media = dialog.locator(".product-hero-media");
      if ((await media.count()) > 0) {
        const box = await media.boundingBox();
        expect(box.height).toBeGreaterThan(110);
        expect(box.height).toBeLessThan(140);
        expect(box.width).toBeLessThanOrEqual(242);
      }
    }

    await page.setViewportSize({ width, height: 900 });
    await page.goto("/timeline");
    await page.locator('a[href="/product/mac-mini-m6-m5-pro"]').waitFor();
    await page.getByRole("button", { name: /^Filters/ }).click();
    const availabilityPills = page.getByRole("group", { name: "Availability" }).getByRole("button");
    await assertSingleRow(availabilityPills);
    await assertBadgeFits(page.getByRole("button", { name: "Available" }));

    await page.goto("/buyers-guide");
    await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
    await assertNoPageOverflow(page);
    const row = page.locator(".buy-guide-row", { hasText: "Studio Display XDR" });
    await expect(row.getByText("From $2,899")).toBeVisible();
    await expect(row.locator(".verdict-pill")).toBeVisible();
    await expect(row.locator(".product-availability-pills, .product-availability-badge")).toHaveCount(0);
  });
}
