import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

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

async function expectFooterContent(page, footer, colorScheme) {
  await expect(page.locator("footer#footer")).toHaveCount(1);
  await expect(footer).toHaveCSS("border-radius", "18px");

  const logo = footer.locator(".footer-logo");
  await expect(logo).toBeVisible();
  await expect(logo).toHaveAttribute("alt", "Apple Blueprints");
  const currentSrc = await logo.evaluate((image) => image.currentSrc);
  expect(currentSrc).toContain(colorScheme === "dark" ? "logo-dark" : "logo-light");

  await expect(footer.getByText("Tracking rumored, announced, and released Apple hardware.")).toBeVisible();
  await expect(
    footer.getByText(
      "Apple Blueprints is an independent project not affiliated with Apple Inc. Apple and product names are trademarks of Apple Inc.",
    ),
  ).toBeVisible();
  await expect(footer.getByRole("link", { name: "Fatheen Nizam" })).toHaveAttribute(
    "href",
    "https://www.fatheennizam.com/",
  );
  await expect(footer.getByRole("button", { name: "Back to top" })).toBeVisible();

  await expect(footer.getByRole("navigation", { name: "Footer", exact: true })).toHaveCount(0);
  const catalogNav = footer.getByRole("navigation", { name: "Catalog", exact: true });
  await expect(catalogNav.getByRole("link", { name: "Timeline" })).toBeVisible();
  await expect(catalogNav.getByRole("link", { name: "Buyer's Guide" })).toBeVisible();
  await expect(catalogNav.getByRole("link", { name: "Explore" })).toBeVisible();
  await expect(catalogNav.getByRole("link", { name: "Deals" })).toBeVisible();
  await expect(catalogNav.getByRole("link", { name: "Compare" })).toBeVisible();

  const extraNav = footer.getByRole("navigation", { name: "Footer links", exact: true });
  await expect(extraNav).toHaveCount(1);
  await expect(extraNav.getByRole("link", { name: "Suggest edit" })).toBeVisible();
  await expect(extraNav.getByRole("link", { name: "Suggest edit" }).locator(".external-link-icon")).toHaveCount(0);
  await expect(extraNav.getByRole("link", { name: /Follow/ })).toBeVisible();
  await expect(extraNav.getByRole("link", { name: /Donate/ })).toBeVisible();
}

for (const viewport of viewports) {
  for (const colorScheme of colorSchemes) {
    test.describe(`footer ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("layout, links, overflow, and WCAG AA on Timeline and Buyer's Guide", async ({ page }) => {
        await page.goto("/");
        await page.locator("#navbar").waitFor();
        const footer = await scrollFooterIntoView(page);
        await expectFooterContent(page, footer, colorScheme);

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
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
      });
    });
  }
}

test("back to top returns to the start of the page", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.locator("#navbar").waitFor();
  await scrollFooterIntoView(page);
  await page.getByRole("button", { name: "Back to top" }).click();
  await expect.poll(async () => page.evaluate(() => window.scrollY)).toBeLessThanOrEqual(2);
  await expect(page.locator("#site-title")).toBeFocused();
});
