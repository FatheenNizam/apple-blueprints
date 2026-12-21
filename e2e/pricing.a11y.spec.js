import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

const PRODUCTS = [
  {
    slug: "mac-mini-m6-m5-pro",
    name: "Mac mini (M6 / M5 Pro)",
    price: "From $899 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "studio-display-xdr",
    name: "Studio Display XDR",
    price: "From $2,899 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-18-pro",
    name: "iPhone 18 Pro",
    price: "From $1,199 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "airpods-max-2",
    name: "AirPods Max 2",
    price: "From $549 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: "Released April 1, 2026",
  },
  {
    slug: "iphone-14",
    name: "iPhone 14",
    price: "Launch price: $829 USD",
    compactPrice: "Launched at $829 USD",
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
  {
    slug: "iphone-16",
    name: "iPhone 16",
    price: "From $829 USD",
    availability: "current",
    availabilityLabel: /Latest model|Previous model/,
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-17",
    name: "iPhone 17",
    price: "From $929 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "macbook-air-13-inch-m5",
    name: "MacBook Air 13-inch (M5)",
    price: "From $1,299 USD",
    availability: "current",
    availabilityLabel: "Latest model",
    status: "Released",
    heroDate: /^Released /,
  },
  {
    slug: "iphone-13",
    name: "iPhone 13",
    price: "Launch price: $829 USD",
    availability: "discontinued",
    availabilityLabel: "Discontinued",
    status: "Released",
    heroDate: /^Released /,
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

      await page.goto("/");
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
      await expect(macMini).toHaveAttribute("aria-label", "Mac mini (M6 / M5 Pro), Released");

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

      const latestModelPill = page
        .getByRole("group", { name: "Availability" })
        .getByRole("button", { name: "Latest model" });
      await assertBadgeFits(latestModelPill);
      await latestModelPill.click();
      await expect(page).toHaveURL("/");
      await page.getByRole("button", { name: /Show \d+ products/ }).click();
      await expect(page.locator('a[href="/product/iphone-18"]')).toHaveCount(0);
      await expect(page.locator('a[href="/product/mac-mini-m6-m5-pro"]')).toBeVisible();
      await expect(page.locator('a[href="/product/iphone-14"]')).toHaveCount(0);

      await page.goto("/buyers-guide");
      await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
      await assertNoPageOverflow(page);
      await assertNoAxeViolations(page);
      const guideRow = page.locator(".buy-guide-row", { hasText: "Mac mini (M6 / M5 Pro)" });
      await expect(guideRow.getByText("From $899 USD")).toBeVisible();
      await expect(guideRow.locator(".verdict-pill")).toBeVisible();
      const priceBox = await guideRow.locator(".buy-guide-price").boundingBox();
      const pillBox = await guideRow.locator(".verdict-pill").boundingBox();
      expect(Math.abs(pillBox.y - (priceBox.y + priceBox.height))).toBeLessThan(16);
      expect(Math.abs(pillBox.x + pillBox.width - (priceBox.x + priceBox.width))).toBeLessThan(8);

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
        await expect(dialog.getByRole("heading", { name: product.name })).toBeVisible();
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
          await expect(statusPills).toHaveCount(0);
          await expect(availabilityPills).toHaveCount(1);
          await expect(availabilityPills).toContainText(product.availabilityLabel);
          const badgeText = (await availabilityPills.innerText()).replace(/\s+/g, " ");
          if (badgeText.includes("Latest model")) {
            await expect(availabilityPills.locator(".product-status-dot")).toBeVisible();
          } else {
            await expect(availabilityPills.locator(".product-status-dot")).toHaveCount(0);
          }
          await assertBadgeFits(availabilityPills);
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
          expect(box.height).toBeGreaterThan(150);
          expect(box.height).toBeLessThan(180);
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
    for (const slug of ["mac-mini-m6-m5-pro", "iphone-14", "iphone-18", "studio-display-xdr"]) {
      await page.goto(`/product/${slug}`);
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      await assertNoPageOverflow(page);
      const hero = dialog.locator(".product-hero");
      const heroBox = await hero.boundingBox();
      expect(heroBox.x).toBeGreaterThanOrEqual(0);
      expect(heroBox.x + heroBox.width).toBeLessThanOrEqual(width + 1);
      const badge = dialog.locator(".product-availability-badge");
      if ((await badge.count()) > 0) {
        await assertBadgeFits(badge);
        const label = (await badge.innerText()).replace(/\s+/g, " ").trim();
        expect(label).toMatch(/Latest model|Previous model|Discontinued/);
        expect(label.includes("\n")).toBeFalsy();
      }
      const media = dialog.locator(".product-hero-media");
      if ((await media.count()) > 0) {
        const box = await media.boundingBox();
        expect(box.height).toBeGreaterThan(150);
        expect(box.height).toBeLessThan(180);
        expect(box.width).toBeLessThanOrEqual(242);
      }
    }

    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    await page.locator('a[href="/product/mac-mini-m6-m5-pro"]').waitFor();
    await page.getByRole("button", { name: /^Filters/ }).click();
    const availabilityPills = page.getByRole("group", { name: "Availability" }).getByRole("button");
    await assertSingleRow(availabilityPills);
    await assertBadgeFits(page.getByRole("button", { name: "Latest model" }));

    await page.goto("/buyers-guide");
    await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
    await assertNoPageOverflow(page);
    const row = page.locator(".buy-guide-row", { hasText: "Studio Display XDR" });
    await expect(row.getByText("From $2,899 USD")).toBeVisible();
    await expect(row.locator(".verdict-pill")).toBeVisible();
  });
}
