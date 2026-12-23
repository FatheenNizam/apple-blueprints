import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const NAV_ORDER = ["Timeline", "Explore", "Compare", "Buyer's Guide", "Deals"];

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

async function expectNavOrder(locator) {
  await expect(locator).toHaveText(NAV_ORDER);
}

async function expectNavIcons(locator, size) {
  const icons = locator.locator(".navbar-link-icon");
  await expect(icons).toHaveCount(NAV_ORDER.length);
  for (let index = 0; index < NAV_ORDER.length; index += 1) {
    const icon = icons.nth(index);
    await expect(icon).toHaveAttribute("aria-hidden", "true");
    await expect(icon).toHaveAttribute("viewBox", "0 0 24 24");
    await expect(icon).toHaveAttribute("stroke-width", "1.8");
    const box = await icon.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(size - 0.5);
    expect(box.width).toBeLessThanOrEqual(size + 0.5);
    expect(box.height).toBeGreaterThanOrEqual(size - 0.5);
    expect(box.height).toBeLessThanOrEqual(size + 0.5);
  }
}

async function expectDesktopNavFits(page) {
  const metrics = await page.locator("#navbar").evaluate((navbar) => {
    const links = [...navbar.querySelectorAll(".navbar-link")];
    const tops = links.map((link) => Math.round(link.getBoundingClientRect().top));
    const rights = links.map((link) => link.getBoundingClientRect().right);
    const search = navbar.querySelector(".navbar-icon-button")?.getBoundingClientRect();
    const navBox = navbar.getBoundingClientRect();
    const linksBox = navbar.querySelector(".navbar-links")?.getBoundingClientRect();
    const logoBox = navbar.querySelector(".navbar-logo")?.getBoundingClientRect();
    const firstLinkLeft = Math.min(...links.map((link) => link.getBoundingClientRect().left));
    return {
      wrap: Math.max(...tops) - Math.min(...tops),
      overflow: navbar.scrollWidth - navbar.clientWidth,
      lastLinkRight: Math.max(...rights),
      searchLeft: search?.left ?? 0,
      navRight: navBox.right,
      logoRight: logoBox?.right ?? 0,
      firstLinkLeft,
      centerDelta: linksBox ? Math.abs(linksBox.left + linksBox.width / 2 - (navBox.left + navBox.width / 2)) : 99,
    };
  });
  expect(metrics.wrap).toBe(0);
  expect(metrics.overflow).toBeLessThanOrEqual(1);
  expect(metrics.lastLinkRight).toBeLessThanOrEqual(metrics.searchLeft - 4);
  expect(metrics.firstLinkLeft).toBeGreaterThanOrEqual(metrics.logoRight + 8);
  expect(metrics.searchLeft).toBeLessThanOrEqual(metrics.navRight);
  expect(metrics.centerDelta).toBeLessThanOrEqual(2);
}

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

test("search on a product page returns to the catalog search field", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/product/example");
  await page.locator("#navbar [aria-label='Search products']").evaluate((button) => button.click());
  await expect(page).toHaveURL(/\/timeline$/);
  await expect(page.locator("#product-search-input")).toBeFocused();
  await expectNoHorizontalOverflow(page);
});

for (const viewport of viewports) {
  for (const colorScheme of colorSchemes) {
    test.describe(`navbar ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("floating pill, search, menu, overflow, and WCAG AA", async ({ page }) => {
        await page.goto("/timeline");
        const navbar = page.locator("#navbar");
        await expect(navbar).toBeVisible();

        const logo = page.locator(".navbar-logo");
        await expect(logo).toBeVisible();
        await expect(logo).toHaveAttribute("alt", "Apple Blueprints");
        await expect(logo).toHaveAttribute("width", "857");
        await expect(logo).toHaveAttribute("height", "160");
        await expect(page.getByRole("heading", { level: 1, name: "Apple Blueprints" })).toBeVisible();
        const currentSrc = await logo.evaluate((image) => image.currentSrc);
        expect(currentSrc).toContain(colorScheme === "dark" ? "logo-dark" : "logo-light");

        const navBox = await navbar.boundingBox();
        expect(navBox.y).toBeGreaterThan(0);
        expect(navBox.y).toBeLessThan(20);
        expect(navBox.x).toBeGreaterThanOrEqual(8);
        expect(navBox.x + navBox.width).toBeLessThanOrEqual(viewport.width - 8);
        await expect(page.locator(".navbar-shell")).toHaveCSS("position", "relative");
        await expect(navbar).toHaveCSS("border-radius", "18px");
        await expect(page.locator(".navbar-icon-button").first()).toHaveCSS("border-radius", "12px");
        const backdrop = await navbar.evaluate((element) => getComputedStyle(element).backdropFilter);
        expect(backdrop).toContain("blur");

        const logoHeight = await logo.evaluate((image) => Number.parseFloat(getComputedStyle(image).height));
        expect(logoHeight).toBeGreaterThanOrEqual(viewport.name === "mobile" ? 32 : 38);
        expect(logoHeight).toBeLessThanOrEqual(viewport.name === "mobile" ? 34.5 : 40.5);

        const timelineTitle = page.getByRole("heading", { level: 2, name: "Timeline" });
        await expect(timelineTitle).toBeVisible();
        await expect(page.getByText("Track rumored, announced, and released Apple products by year.")).toBeVisible();
        const titleBox = await timelineTitle.boundingBox();
        expect(titleBox.y - (navBox.y + navBox.height)).toBeGreaterThanOrEqual(26);
        expect(titleBox.y - (navBox.y + navBox.height)).toBeLessThanOrEqual(32);

        const searchField = page.locator("#product-search-input");
        const searchBox = await searchField.boundingBox();
        expect(searchBox.y).toBeGreaterThanOrEqual(navBox.y + navBox.height + 16);
        await expect(page.locator(".catalog-view-toggle")).toHaveCount(0);
        await expect(page.getByRole("list", { name: "Product status key" })).toHaveCount(0);

        const searchButton = page.getByRole("button", { name: "Search products" });
        const searchButtonBox = await searchButton.boundingBox();
        expect(searchButtonBox.width).toBeGreaterThanOrEqual(40);
        expect(searchButtonBox.height).toBeGreaterThanOrEqual(40);
        await searchButton.click();
        await expect(page.locator("#product-search-input")).toBeFocused();

        if (viewport.name === "mobile") {
          await page.evaluate(() => window.scrollTo(0, 900));
          await page.waitForFunction(() => document.getElementById("navbar").getBoundingClientRect().bottom < 0);
          const yearTop = await page.evaluate(() => {
            const year = document.querySelector(".year-jump-sticky");
            return year ? year.getBoundingClientRect().top : null;
          });
          if (yearTop !== null) {
            expect(yearTop).toBeGreaterThanOrEqual(-1);
            expect(yearTop).toBeLessThanOrEqual(1);
          }
          await page.evaluate(() => window.scrollTo(0, 0));

          const menuButton = page.getByRole("button", { name: "Menu" });
          await expect(menuButton).toBeVisible();
          const menuButtonBox = await menuButton.boundingBox();
          expect(menuButtonBox.width).toBeGreaterThanOrEqual(40);
          expect(menuButtonBox.height).toBeGreaterThanOrEqual(40);

          await menuButton.click();
          const menu = page.locator("#navbar-menu");
          await expect(menu).toBeVisible();
          await expect(menu).toHaveCSS("border-radius", "18px");
          await expect(menu.locator(".navbar-dropdown-link").first()).toHaveCSS("border-radius", "12px");
          await expect(menuButton).toHaveAttribute("aria-expanded", "true");
          await expect(menu.getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");
          await expectNavOrder(menu.locator(".navbar-dropdown-link"));
          await expectNavIcons(menu, 20);
          await expect(menu.getByRole("link", { name: "Buyer's Guide" })).toBeVisible();
          await expect(menu.getByRole("link", { name: "Explore" })).toBeVisible();
          await expect(menu.getByRole("link", { name: "Deals" })).toBeVisible();
          await expect(menu.getByRole("link", { name: "Compare" })).toBeVisible();
          await expectNoAxeViolations(page);

          await page.keyboard.press("Escape");
          await expect(menu).toBeHidden();
          await expect(menuButton).toBeFocused();
          await expect(menuButton).toHaveAttribute("aria-expanded", "false");

          await menuButton.click();
          await page.mouse.click(8, viewport.height - 24);
          await expect(menu).toBeHidden();

          await menuButton.click();
          await menu.getByRole("link", { name: "Explore" }).click();
          await expect(page).toHaveURL(/\/explore$/);
          await expect(menu).toBeHidden();
          await expect(page.getByRole("heading", { name: "Explore" })).toBeVisible();
          await page.getByRole("button", { name: "Menu" }).click();
          await page.locator("#navbar-menu").getByRole("link", { name: "Buyer's Guide" }).click();
          await expect(page).toHaveURL(/\/buyers-guide$/);
          await expect(menu).toBeHidden();
          await expect(page.getByRole("heading", { name: "Buyer's Guide" })).toBeVisible();
          const guideSearch = await page.locator("#product-search-input").boundingBox();
          const guideNav = await page.locator("#navbar").boundingBox();
          expect(guideSearch.y).toBeGreaterThanOrEqual(guideNav.y + guideNav.height + 16);
        } else {
          await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
          const links = page.locator(".navbar-links");
          await expect(links.getByRole("link", { name: "Timeline" })).toHaveAttribute("aria-current", "page");
          await expectNavOrder(links.locator(".navbar-link"));
          await expectNavIcons(links, 18);
          await expectDesktopNavFits(page);
          await expect(links.getByRole("link", { name: "Buyer's Guide" })).toBeVisible();
          await expect(links.getByRole("link", { name: "Explore" })).toBeVisible();
          await expect(links.getByRole("link", { name: "Deals" })).toBeVisible();
          await expect(links.getByRole("link", { name: "Compare" })).toBeVisible();
          await links.getByRole("link", { name: "Explore" }).click();
          await expect(page).toHaveURL(/\/explore$/);
          await expect(page.locator(".navbar-links").getByRole("link", { name: "Explore" })).toHaveAttribute(
            "aria-current",
            "page",
          );
          await expect(page.locator(".navbar-links").getByRole("link", { name: "Timeline" })).not.toHaveAttribute(
            "aria-current",
            "page",
          );
          await page.locator(".navbar-links").getByRole("link", { name: "Buyer's Guide" }).click();
          await expect(page).toHaveURL(/\/buyers-guide$/);
          await expect(page.locator(".navbar-links").getByRole("link", { name: "Buyer's Guide" })).toHaveAttribute(
            "aria-current",
            "page",
          );
        }

        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
      });
    });
  }
}

for (const width of [1024, 1280, 1440]) {
  for (const colorScheme of colorSchemes) {
    test(`navbar fits at ${width}px ${colorScheme}`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/timeline");
      await expect(page.locator("#navbar")).toBeVisible();
      await expect(page.getByRole("button", { name: "Menu" })).toBeHidden();
      await expectNavOrder(page.locator(".navbar-links .navbar-link"));
      await expectNavIcons(page.locator(".navbar-links"), 18);
      await expectDesktopNavFits(page);
      await expectNoHorizontalOverflow(page);
    });
  }
}
