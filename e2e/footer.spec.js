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

const SHOP_LINKS = ["Buyer's Guide", "Compare", "Deals"];
const BROWSE_LINKS = MENU_ORDER.filter((title) => !SHOP_LINKS.includes(title));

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

  await expect(brand.getByText("Know when to buy your next Apple product.")).toBeVisible();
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

  const social = brand.getByRole("list", { name: "Follow Apple Blueprints" }).getByRole("link");
  await expect(social).toHaveCount(6);
  for (const link of await social.all()) {
    await expect(link).toHaveAttribute("href", /^https:\/\//);
    await expect(link).toHaveAttribute("target", "_blank");
    await expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }

  const nav = (name) => footer.getByRole("navigation", { name, exact: true });
  await expect(nav("Shop").getByRole("link")).toHaveText(SHOP_LINKS);
  await expect(nav("Browse").getByRole("link")).toHaveText(BROWSE_LINKS);
  const about = nav("About");
  await expect(about.getByRole("link")).toHaveText([/How we decide/, /Suggest edit/, /Donate/, /Privacy Policy/]);
  await expect(about.getByRole("link", { name: "Suggest edit" }).locator(".external-link-icon")).toHaveCount(0);
  await expect(about.getByRole("link", { name: /Donate/ })).toHaveAttribute("target", "_blank");
  await expect(about.getByRole("link", { name: /Donate/ })).toHaveAttribute("rel", "noopener noreferrer");
}

async function expectFooterLayout(footer, viewport) {
  const logoBox = await footer.locator(".footer-logo").boundingBox();
  const taglineBox = await footer.locator(".footer-tagline").boundingBox();
  const socialBox = await footer.locator(".footer-social").boundingBox();
  const groupsBox = await footer.locator(".footer-link-groups").boundingBox();
  const backBox = await footer.getByRole("button", { name: "Back to top" }).boundingBox();
  const themeBox = await footer.locator(".theme-switch").boundingBox();

  expect(taglineBox.y).toBeGreaterThanOrEqual(logoBox.y + logoBox.height - 2);
  expect(Math.abs(taglineBox.x - logoBox.x)).toBeLessThanOrEqual(2);
  expect(socialBox.y).toBeGreaterThanOrEqual(taglineBox.y + taglineBox.height - 2);

  // Three columns of links, level with each other.
  const boxes = [];
  for (const name of ["Shop", "Browse", "About"]) {
    boxes.push(await footer.getByRole("navigation", { name, exact: true }).boundingBox());
  }
  for (let index = 1; index < boxes.length; index += 1) {
    expect(boxes[index].x).toBeGreaterThanOrEqual(boxes[index - 1].x + boxes[index - 1].width);
    expect(Math.abs(boxes[index].y - boxes[0].y)).toBeLessThanOrEqual(2);
  }

  // Back to top sits at the far end of the theme switch's row, under the links.
  expect(backBox.y).toBeGreaterThanOrEqual(groupsBox.y + groupsBox.height);
  expect(backBox.x).toBeGreaterThan(themeBox.x + themeBox.width);
  expect(Math.abs(backBox.y + backBox.height / 2 - (themeBox.y + themeBox.height / 2))).toBeLessThanOrEqual(4);

  const shopLinks = footer.getByRole("navigation", { name: "Shop", exact: true }).getByRole("link");
  const firstLink = await shopLinks.nth(0).boundingBox();
  const secondLink = await shopLinks.nth(1).boundingBox();
  const linkGap = secondLink.y - (firstLink.y + firstLink.height);
  expect(linkGap).toBeGreaterThanOrEqual(8);
  expect(linkGap).toBeLessThanOrEqual(14);

  if (viewport.name === "desktop") {
    expect(groupsBox.x).toBeGreaterThan(logoBox.x + logoBox.width);
  } else {
    expect(groupsBox.y).toBeGreaterThan(socialBox.y + socialBox.height - 2);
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
