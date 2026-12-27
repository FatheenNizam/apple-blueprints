import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { MENU_ORDER } from "./menuOrder.js";

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

const colorSchemes = ["light", "dark"];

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

async function scrollFooterIntoView(page) {
  const footer = page.locator("#footer");
  await footer.scrollIntoViewIfNeeded();
  await expect(footer).toBeVisible();
  return footer;
}

const CATALOG_LINK_ORDER = MENU_ORDER;

async function expectFooterContent(page, footer, colorScheme) {
  await expect(page.locator("footer#footer")).toHaveCount(1);
  await expect(footer).toHaveCSS("border-radius", "18px");

  const brand = footer.locator(".footer-brand");
  const logo = brand.locator(".footer-logo");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("alt", "Apple Blueprints");
  await expect(logo).toHaveAttribute("width", "600");
  await expect(logo).toHaveAttribute("height", "112");
  const currentSrc = await logo.evaluate((image) => image.currentSrc);
  expect(currentSrc).toContain(colorScheme === "dark" ? "logo-dark" : "logo-light");

  await expect(brand.getByText("Tracking rumored, announced, and released Apple hardware.")).toBeVisible();
  await expect(
    footer.getByText(
      "Apple Blueprints is an independent project not affiliated with Apple Inc. Apple and product names are trademarks of Apple Inc.",
    ),
  ).toBeVisible();
  await expect(footer.locator(".footer-credit")).toContainText("Apple Blueprints.");
  await expect(footer.locator(".footer-credit")).not.toContainText("Created by");
  await expect(footer.getByRole("button", { name: "Back to top" })).toBeVisible();

  await expect(footer.getByRole("navigation", { name: "Footer", exact: true })).toHaveCount(0);
  const catalogNav = footer.getByRole("navigation", { name: "Catalog", exact: true });
  await expect(catalogNav.locator(".footer-nav-heading")).toHaveText("Pages");
  await expect(catalogNav.getByRole("link")).toHaveText(CATALOG_LINK_ORDER);

  const extraNav = footer.getByRole("navigation", { name: "Footer links", exact: true });
  await expect(extraNav).toHaveCount(1);
  await expect(extraNav.locator(".footer-nav-heading")).toHaveText("Connect");
  await expect(extraNav.getByRole("link", { name: "Suggest edit" })).toBeVisible();
  await expect(extraNav.getByRole("link", { name: "Suggest edit" }).locator(".external-link-icon")).toHaveCount(0);
  await expect(extraNav.getByRole("link", { name: /Follow/ })).toBeVisible();
  await expect(extraNav.getByRole("link", { name: /Donate/ })).toBeVisible();
  await expect(extraNav.getByRole("link", { name: /Follow/ })).toHaveAttribute("target", "_blank");
  await expect(extraNav.getByRole("link", { name: /Follow/ })).toHaveAttribute("rel", "noopener noreferrer");
  await expect(extraNav.getByRole("link", { name: /Donate/ })).toHaveAttribute("target", "_blank");
  await expect(extraNav.getByRole("link", { name: /Donate/ })).toHaveAttribute("rel", "noopener noreferrer");
}

async function expectFooterLayout(footer, viewport) {
  const logoBox = await footer.locator(".footer-logo").boundingBox();
  const taglineBox = await footer.locator(".footer-tagline").boundingBox();
  const backBox = await footer.getByRole("button", { name: "Back to top" }).boundingBox();
  const catalogBox = await footer.getByRole("navigation", { name: "Catalog", exact: true }).boundingBox();
  const extraBox = await footer.getByRole("navigation", { name: "Footer links", exact: true }).boundingBox();
  const groups = footer.locator(".footer-link-groups");

  expect(taglineBox.y).toBeGreaterThanOrEqual(logoBox.y + logoBox.height - 2);
  expect(Math.abs(taglineBox.x - logoBox.x)).toBeLessThanOrEqual(2);
  expect(backBox.x).toBeGreaterThan(logoBox.x + logoBox.width);
  expect(Math.abs(backBox.y - logoBox.y)).toBeLessThanOrEqual(12);

  const columns = await groups.evaluate(
    (element) => getComputedStyle(element).gridTemplateColumns.split(" ").filter(Boolean).length,
  );
  expect(columns).toBe(2);
  expect(extraBox.x).toBeGreaterThan(catalogBox.x + catalogBox.width - 4);
  expect(Math.abs(catalogBox.y - extraBox.y)).toBeLessThanOrEqual(2);

  const catalogLinks = footer.getByRole("navigation", { name: "Catalog", exact: true }).getByRole("link");
  const firstLink = await catalogLinks.nth(0).boundingBox();
  const secondLink = await catalogLinks.nth(1).boundingBox();
  const linkGap = secondLink.y - (firstLink.y + firstLink.height);
  expect(linkGap).toBeGreaterThanOrEqual(8);
  expect(linkGap).toBeLessThanOrEqual(14);

  if (viewport.name === "desktop") {
    expect(catalogBox.x).toBeGreaterThan(logoBox.x + logoBox.width);
    expect(backBox.x).toBeGreaterThan(extraBox.x + extraBox.width - 4);
  } else {
    expect(catalogBox.y).toBeGreaterThan(taglineBox.y + taglineBox.height - 2);
  }
}

for (const viewport of viewports) {
  for (const colorScheme of colorSchemes) {
    test.describe(`footer ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("layout, links, overflow, and WCAG AA on Timeline and Buyer's Guide", async ({ page }) => {
        await page.goto("/timeline");
        await page.locator("#navbar").waitFor();
        const footer = await scrollFooterIntoView(page);
        await expectFooterContent(page, footer, colorScheme);
        await expectFooterLayout(footer, viewport);

        const navBox = await page.locator("#navbar").boundingBox();
        const footerBox = await footer.boundingBox();
        expect(Math.abs(footerBox.x - navBox.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(footerBox.width - navBox.width)).toBeLessThanOrEqual(1);
        expect(footerBox.x).toBeGreaterThanOrEqual(8);
        expect(footerBox.x + footerBox.width).toBeLessThanOrEqual(viewport.width - 8);

        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);

        await page.goto("/buyers-guide");
        await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
        const guideFooter = await scrollFooterIntoView(page);
        await expectFooterContent(page, guideFooter, colorScheme);
        await expectFooterLayout(guideFooter, viewport);
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
      });
    });
  }
}

test("back to top returns to the start of the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/timeline");
  await page.locator("#navbar").waitFor();
  await scrollFooterIntoView(page);
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(2);
  await expect(page.locator("#site-title")).toBeFocused();
});
