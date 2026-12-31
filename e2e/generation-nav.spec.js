import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";
import { splitChipName } from "../src/chipName.js";

const ARTIFACTS = "/opt/cursor/artifacts";

const PRODUCTS = {
  both: {
    slug: "iphone-18-pro",
    name: "iPhone 18 Pro",
    previous: true,
    next: true,
  },
  previousOnly: {
    slug: "mac-mini-m6-m5-pro",
    name: "Mac mini (M6 / M5 Pro)",
    previous: true,
    next: false,
  },
  nextOnly: {
    slug: "iphone-12",
    name: "iPhone 12",
    previous: false,
    next: true,
  },
};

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

async function openProductModal(page, product) {
  await page.goto(`/product/${product.slug}`);
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: splitChipName(product.name).name, exact: true })).toBeVisible();
  const footer = dialog.locator(".product-card-footer");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeVisible();
  return { dialog, footer };
}

async function expectBorderedNavButton(locator) {
  await expect(locator).toBeVisible();
  await expect(locator).toHaveCSS("border-top-style", "solid");
  await expect(locator).toHaveCSS("border-top-width", "1px");
  await expect(locator).toHaveCSS("border-radius", "10px");
  await expect(locator).toHaveCSS("font-weight", "400");
  const box = await locator.boundingBox();
  expect(box.height).toBeGreaterThanOrEqual(36);
  return box;
}

async function expectDesktopFooterAlignment(footer, product) {
  const footerBox = await footer.boundingBox();
  const previous = footer.getByRole("link", { name: /^Previous model/ });
  const next = footer.getByRole("link", { name: /^Next model/ });
  const nav = footer.locator(".generation-nav");
  const navBox = await nav.boundingBox();

  expect(Math.abs(navBox.width - (footerBox.width - 64))).toBeLessThanOrEqual(2);

  if (product.previous) {
    const previousBox = await expectBorderedNavButton(previous);
    expect(previousBox.x - footerBox.x).toBeLessThanOrEqual(36);
    expect(previousBox.width).toBeLessThan(footerBox.width / 2);
  } else {
    await expect(previous).toHaveCount(0);
  }

  if (product.next) {
    const nextBox = await expectBorderedNavButton(next);
    expect(footerBox.x + footerBox.width - (nextBox.x + nextBox.width)).toBeLessThanOrEqual(36);
    expect(nextBox.width).toBeLessThan(footerBox.width / 2);
  } else {
    await expect(next).toHaveCount(0);
  }

  if (product.previous && product.next) {
    const previousBox = await previous.boundingBox();
    const nextBox = await next.boundingBox();
    expect(nextBox.x - (previousBox.x + previousBox.width)).toBeGreaterThan(80);
  }
}

async function expectMobileFooterLayout(footer, product) {
  const footerBox = await footer.boundingBox();
  const previous = footer.getByRole("link", { name: /^Previous model/ });
  const next = footer.getByRole("link", { name: /^Next model/ });
  const nav = footer.locator(".generation-nav");
  await expect(nav).toHaveCSS("display", "grid");

  if (product.previous) {
    const previousBox = await expectBorderedNavButton(previous);
    expect(previousBox.width).toBeGreaterThan(footerBox.width * 0.35);
  } else {
    await expect(previous).toHaveCount(0);
  }

  if (product.next) {
    const nextBox = await expectBorderedNavButton(next);
    expect(nextBox.width).toBeGreaterThan(footerBox.width * 0.35);
  } else {
    await expect(next).toHaveCount(0);
  }

  if (product.previous && product.next) {
    const previousBox = await previous.boundingBox();
    const nextBox = await next.boundingBox();
    expect(Math.abs(previousBox.y - nextBox.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(previousBox.width - nextBox.width)).toBeLessThanOrEqual(2);
    expect(nextBox.x).toBeGreaterThan(previousBox.x + previousBox.width);
  }

  if (product.previous && !product.next) {
    const previousBox = await previous.boundingBox();
    expect(previousBox.x - footerBox.x).toBeLessThanOrEqual(20);
  }

  if (product.next && !product.previous) {
    const nextBox = await next.boundingBox();
    expect(footerBox.x + footerBox.width - (nextBox.x + nextBox.width)).toBeLessThanOrEqual(20);
  }
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

for (const colorScheme of ["light", "dark"]) {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 900 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    test.describe(`generation nav ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      for (const product of Object.values(PRODUCTS)) {
        test(`${product.slug} footer alignment, overflow, and WCAG AA`, async ({ page }) => {
          const { dialog, footer } = await openProductModal(page, product);
          await expect(dialog.getByRole("navigation", { name: "Generation navigation" })).toBeVisible();

          if (viewport.name === "desktop") {
            await expectDesktopFooterAlignment(footer, product);
          } else {
            await expectMobileFooterLayout(footer, product);
          }

          await expectNoHorizontalOverflow(page);
          await expectNoAxeViolations(page);

          if (product.slug === "iphone-18-pro" && viewport.name === "desktop") {
            await footer.screenshot({
              path: `${ARTIFACTS}/modal-footer-desktop-${colorScheme}.png`,
            });
          }
          if (product.slug === "iphone-18-pro" && viewport.name === "mobile" && colorScheme === "light") {
            await footer.screenshot({
              path: `${ARTIFACTS}/modal-footer-mobile-light.png`,
            });
          }
        });
      }
    });
  }
}
