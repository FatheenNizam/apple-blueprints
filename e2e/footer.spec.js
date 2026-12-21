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

        const siteNav = footer.getByRole("navigation", { name: "Footer" });
        await expect(siteNav.getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");
        await expect(siteNav.getByRole("link", { name: "Buyer's Guide" })).toBeVisible();

        const extraNav = footer.getByRole("navigation", { name: "Footer links" });
        await expect(extraNav.getByRole("link", { name: "Suggest edit" })).toBeVisible();
        await expect(extraNav.getByRole("link", { name: /Follow/ })).toBeVisible();
        await expect(extraNav.getByRole("link", { name: /Donate/ })).toBeVisible();

        const navBox = await page.locator("#navbar").boundingBox();
        const footerBox = await footer.boundingBox();
        expect(Math.abs(footerBox.x - navBox.x)).toBeLessThanOrEqual(1);
        expect(Math.abs(footerBox.width - navBox.width)).toBeLessThanOrEqual(1);
        expect(footerBox.x).toBeGreaterThanOrEqual(8);
        expect(footerBox.x + footerBox.width).toBeLessThanOrEqual(viewport.width - 8);

        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);

        await siteNav.getByRole("link", { name: "Buyer's Guide" }).click();
        await expect(page).toHaveURL(/\/buyers-guide$/);
        await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();
        const guideFooter = await scrollFooterIntoView(page);
        await expect(
          guideFooter.getByRole("navigation", { name: "Footer" }).getByRole("link", { name: "Buyer's Guide" }),
        ).toHaveAttribute("aria-current", "page");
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
