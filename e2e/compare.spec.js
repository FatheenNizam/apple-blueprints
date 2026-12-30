import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import fs from "node:fs";

const ARTIFACTS = "/opt/cursor/artifacts";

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

function collectPageErrors(page, { includeNetwork = false } = {}) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(String(error)));
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  if (includeNetwork) {
    page.on("requestfailed", (request) => {
      errors.push(`requestfailed ${request.failure()?.errorText || "failed"} ${request.url()}`);
    });
    page.on("response", (response) => {
      if (response.status() >= 400) {
        errors.push(`http ${response.status()} ${response.url()}`);
      }
    });
  }
  return errors;
}

async function expectPillHugsText(pill, container) {
  const pillBox = await pill.boundingBox();
  const containerBox = await container.boundingBox();
  expect(pillBox, "pill bounding box").toBeTruthy();
  expect(containerBox, "container bounding box").toBeTruthy();
  expect(pillBox.width).toBeGreaterThan(24);
  expect(pillBox.width).toBeLessThan(containerBox.width);

  const hug = await pill.evaluate((element) => {
    const styles = getComputedStyle(element);
    const padding =
      Number.parseFloat(styles.paddingLeft) +
      Number.parseFloat(styles.paddingRight) +
      Number.parseFloat(styles.borderLeftWidth) +
      Number.parseFloat(styles.borderRightWidth);
    const range = document.createRange();
    range.selectNodeContents(element);
    const textWidth = range.getBoundingClientRect().width;
    return {
      pillWidth: element.getBoundingClientRect().width,
      textWidth,
      padding,
    };
  });
  expect(hug.pillWidth).toBeLessThanOrEqual(hug.textWidth + hug.padding + 16);
}

async function waitForCompare(page) {
  await expect(page.getByRole("heading", { name: "Compare" })).toBeVisible();
  await expect(page.locator(".compare-header-title").first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

async function expectEqualWidths(widths, label) {
  expect(widths.length, `${label} column count`).toBeGreaterThan(1);
  const max = Math.max(...widths);
  const min = Math.min(...widths);
  expect(max - min, `${label} widths: ${widths.map((width) => width.toFixed(2)).join(", ")}`).toBeLessThanOrEqual(1);
}

async function expectEqualProductColumnWidths(page) {
  const widths = await page.evaluate(() => {
    const isVisible = (element) => {
      const style = getComputedStyle(element);
      return style.display !== "none" && style.visibility !== "hidden";
    };
    const measure = (nodes) => nodes.filter(isVisible).map((node) => node.getBoundingClientRect().width);
    const headerCells = [...document.querySelectorAll(".compare-hero-grid .compare-column")];
    const bodyCells = [...document.querySelectorAll(".compare-section:first-of-type .compare-spec-cell")];
    const slots = [...document.querySelectorAll(".compare-slot")];
    return {
      headers: measure(headerCells),
      body: measure(bodyCells),
      slots: measure(slots),
    };
  });

  await expectEqualWidths(widths.headers, "header");
  await expectEqualWidths(widths.body, "body");
  await expectEqualWidths(widths.slots, "slot");
}

async function expectPickerColumnsAlignWithTable(page) {
  const alignment = await page.evaluate(() => {
    const slots = [...document.querySelectorAll(".compare-slot")];
    const columns = [...document.querySelectorAll(".compare-hero-grid .compare-column")];
    return slots.map((slot, index) => {
      const slotBox = slot.getBoundingClientRect();
      const columnBox = columns[index]?.getBoundingClientRect();
      return {
        slotLeft: slotBox.left,
        slotWidth: slotBox.width,
        columnLeft: columnBox?.left ?? null,
        columnWidth: columnBox?.width ?? null,
      };
    });
  });

  expect(alignment.length).toBeGreaterThan(1);
  for (const [index, column] of alignment.entries()) {
    expect(column.columnLeft, `missing table column for picker ${index + 1}`).not.toBeNull();
    expect(
      Math.abs(column.slotLeft - column.columnLeft),
      `picker ${index + 1} left ${column.slotLeft.toFixed(2)} vs column ${column.columnLeft.toFixed(2)}`,
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(column.slotWidth - column.columnWidth),
      `picker ${index + 1} width ${column.slotWidth.toFixed(2)} vs column ${column.columnWidth.toFixed(2)}`,
    ).toBeLessThanOrEqual(2);
  }
}

async function expectNoCompareSlotControls(page) {
  await expect(page.getByRole("button", { name: "Add product" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Remove" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Swap" })).toHaveCount(0);
}

async function expectDropdownTriggerGap(page, minimumGap = 12) {
  const gaps = await page.evaluate(() => {
    const triggers = [...document.querySelectorAll(".compare-slot-trigger")];
    return triggers.slice(1).map((trigger, index) => {
      const previous = triggers[index].getBoundingClientRect();
      const current = trigger.getBoundingClientRect();
      return current.left - previous.right;
    });
  });
  expect(gaps.length).toBeGreaterThan(0);
  for (const [index, gap] of gaps.entries()) {
    expect(gap, `dropdown gap ${index + 1}: ${gap.toFixed(2)}`).toBeGreaterThanOrEqual(minimumGap);
  }
}

async function expectNoClippedCompareContent(page) {
  const clipped = await page.evaluate(() => {
    const nodes = [
      ...document.querySelectorAll(
        ".compare-header-card, .compare-header-title, .compare-header-image, .compare-spec-cell, .compare-column, .product-availability-pills, .product-availability-badge, .product-status-label, .verdict-pill",
      ),
    ];
    return nodes
      .filter((node) => node.scrollWidth - node.clientWidth > 1)
      .map((node) => `${node.className}: ${node.scrollWidth}>${node.clientWidth}`);
  });
  expect(clipped, clipped.join("\n")).toEqual([]);
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

test("compare default state loads a live preset with paired pills and unlocked prices", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare");
  await waitForCompare(page);
  await expect(page).toHaveURL(/\/compare\?products=/);
  await expect(page.getByRole("button", { name: "iPhones" })).toBeVisible();
  await expect(page.getByRole("button", { name: "MacBooks" })).toBeVisible();
  await expect(page.getByRole("button", { name: "iPads" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Apple Watch" })).toBeVisible();
  await expect(page.getByRole("button", { name: "AirPods" })).toBeVisible();
  await expect(page.getByRole("button", { name: "iPhones" })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Compare Apple products side by side across specs, deals, and Buyer's Guide timing.")).toBeVisible();
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("iPhone 17");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("iPhone Air");
  await expect(page.locator(".compare-header-title").nth(2)).toHaveText("iPhone 16");
  await expect(page).toHaveURL(/products=iphone-17(?:,|%2C)iphone-air(?:,|%2C)iphone-16/);
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await expect(page.locator(".compare-header-card .product-availability-badge")).toHaveCount(0);
  await expect(page.locator(".compare-header-card .product-status-label")).toHaveCount(0);
  await expect(page.locator(".compare-slot-trigger-chevron")).toHaveCount(3);
  await expect(page.getByText(/From \$[0-9,]+/).first()).toBeVisible();
  await expect(page.getByText(/carrier|activated/i)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Buyer's Guide" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Chip" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Display" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Camera" })).toBeVisible();
  await expect(page.getByRole("heading", { name: "Product Line" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Overview" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Announcement Date" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Health & Fitness" })).toHaveCount(0);
  await expectEqualProductColumnWidths(page);
  await expectPickerColumnsAlignWithTable(page);
  await expectDropdownTriggerGap(page);
  await expectNoCompareSlotControls(page);
  await expectNoClippedCompareContent(page);
  await expectNoHorizontalOverflow(page);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("mobile compare dropdowns truncate long product names with an ellipsis", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare?products=macbook-air-13-inch-m5,macbook-air-15-inch-m5");
  await waitForCompare(page);

  const truncation = await page.locator(".compare-slot-trigger").evaluateAll((triggers) =>
    triggers.map((trigger) => {
      const label = trigger.querySelector(".compare-slot-trigger-label");
      const chevron = trigger.querySelector(".compare-slot-trigger-chevron");
      const triggerBox = trigger.getBoundingClientRect();
      const labelBox = label.getBoundingClientRect();
      const chevronBox = chevron.getBoundingClientRect();
      const styles = getComputedStyle(label);
      return {
        text: label.textContent,
        overflow: styles.overflow,
        textOverflow: styles.textOverflow,
        whiteSpace: styles.whiteSpace,
        truncated: label.scrollWidth > label.clientWidth,
        hasChevron: Boolean(chevron),
        labelClearsChevron: labelBox.right <= chevronBox.left - 4,
        chevronFitsTrigger: chevronBox.right <= triggerBox.right - 8,
      };
    }),
  );

  expect(truncation.length).toBe(2);
  for (const item of truncation) {
    expect(item.overflow).toBe("hidden");
    expect(item.textOverflow).toBe("ellipsis");
    expect(item.whiteSpace).toBe("nowrap");
    expect(item.truncated, `${item.text} should truncate on mobile`).toBe(true);
    expect(item.hasChevron).toBe(true);
    expect(item.labelClearsChevron).toBe(true);
    expect(item.chevronFitsTrigger).toBe(true);
  }

  await page.screenshot({ path: `${ARTIFACTS}/compare-mobile-dropdown-truncation.png`, fullPage: false });
});

test("compare shows qualifying refurbished deals and hides non-qualifying prices", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare?products=macbook-air-13-inch-m5,macbook-air-15-inch-m5,macbook-pro-14-inch-m5-pro-m5-max");
  await waitForCompare(page);
  await expect(page.getByRole("heading", { name: "Active Deals" })).toBeVisible();
  const dealLink = page.locator(".compare-deal-link").first();
  await expect(dealLink).toBeVisible();
  await expect(dealLink).toHaveText(/Refurbished from\s*Current price\s*\$[0-9,.]+.*Original price \$[0-9,.]+.*Save \$[0-9,.]+/);
  await expect(page.getByText(/USD/)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Health & Fitness" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Camera" })).toBeVisible();
});

test("product pickers align with the comparison table columns", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });

  await page.goto("/compare?products=iphone-17,iphone-16");
  await waitForCompare(page);
  await expect(page.locator(".compare-slot")).toHaveCount(3);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expectPickerColumnsAlignWithTable(page);
  await expectDropdownTriggerGap(page);
  await expectNoCompareSlotControls(page);

  await page.goto("/compare?products=iphone-17,iphone-16,iphone-air");
  await waitForCompare(page);
  await expect(page.locator(".compare-slot")).toHaveCount(3);
  await expectPickerColumnsAlignWithTable(page);
  await expectDropdownTriggerGap(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare?products=iphone-17,iphone-16,iphone-air");
  await waitForCompare(page);
  await expect(page.locator(".compare-slot")).toHaveCount(2);
  await expect(page.locator(".compare-header-title")).toHaveCount(2);
  await expect(page.locator(".compare-slot-spacer")).toHaveCount(0);
  await expect(page.getByText("Swipe to see 3rd product →")).toHaveCount(0);
  await expectPickerColumnsAlignWithTable(page);
  await expectDropdownTriggerGap(page);
  await expectNoCompareSlotControls(page);
});

test("compare defaults to three products on desktop and two on mobile without query params", async ({ page }) => {
  const errors = collectPageErrors(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-slot")).toHaveCount(3);
  await expect(page).toHaveURL(/products=iphone-17(?:,|%2C)iphone-air(?:,|%2C)iphone-16/);
  await expect(page.getByRole("button", { name: "iPhones" })).toHaveAttribute("aria-pressed", "true");
  await expectEqualProductColumnWidths(page);
  await expectPickerColumnsAlignWithTable(page);
  await expectDropdownTriggerGap(page);
  await expectNoCompareSlotControls(page);
  await expectNoHorizontalOverflow(page);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(2);
  await expect(page.locator(".compare-slot")).toHaveCount(2);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("iPhone 17");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("iPhone Air");
  await expect(page.getByRole("button", { name: "iPhones" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/products=iphone-17(?:,|%2C)iphone-air(?:$|&)/);
  await expect(page).not.toHaveURL(/iphone-16/);
  await expectEqualProductColumnWidths(page);
  await expectDropdownTriggerGap(page);
  await expectNoCompareSlotControls(page);
  await expectNoHorizontalOverflow(page);

  await page.goto("/compare?products=iphone-17,iphone-air,iphone-16");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(2);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("iPhone 17");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("iPhone Air");
  await expect(page).toHaveURL(/products=iphone-17(?:,|%2C)iphone-air(?:,|%2C)iphone-16/);
  await expect(page.getByText("Swipe to see 3rd product →")).toHaveCount(0);
  await expectEqualProductColumnWidths(page);

  expect(errors, errors.join("\n")).toEqual([]);
});

test("presets, picking, and URL persistence work", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare");
  await waitForCompare(page);
  await expectNoCompareSlotControls(page);

  await page.getByRole("button", { name: "MacBooks" }).click();
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("MacBook Air 13-inch (M5)");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("MacBook Air 15-inch (M5)");
  await expect(page.locator(".compare-header-title").nth(2)).toHaveText("MacBook Pro 14-inch (M6)");
  await expect(page.getByRole("button", { name: "MacBooks" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(/products=macbook-air-13-inch-m5(?:,|%2C)macbook-air-15-inch-m5(?:,|%2C)macbook-pro-14-inch-m6/);

  await page.reload();
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("MacBook Air 13-inch (M5)");
  await expect(page.getByRole("button", { name: "MacBooks" })).toHaveAttribute("aria-pressed", "true");

  await page.locator(".compare-slot-trigger").nth(2).click();
  await page.locator("#compare-picker-search").fill("iPhone 17");
  await page.getByRole("option", { name: "iPhone 17 iPhone" }).click();
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title", { hasText: "iPhone 17" })).toBeVisible();
  await expect(page.getByRole("button", { name: "MacBooks" })).toHaveAttribute("aria-pressed", "false");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare");
  await waitForCompare(page);
  await page.getByRole("button", { name: "MacBooks" }).click();
  await expect(page.locator(".compare-header-title")).toHaveCount(2);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("MacBook Air 13-inch (M5)");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("MacBook Air 15-inch (M5)");
  await expect(page.getByRole("button", { name: "MacBooks" })).toHaveAttribute("aria-pressed", "true");
  await expect(page).toHaveURL(
    /products=macbook-air-13-inch-m5(?:,|%2C)macbook-air-15-inch-m5(?:,|%2C)macbook-pro-14-inch-m6/,
  );

  await expectNoCompareSlotControls(page);
  await expectNoHorizontalOverflow(page);
  expect(errors, errors.join("\n")).toEqual([]);
});

async function expectVisibleCompareTitles(page, names) {
  await expect(page.locator(".compare-header-title")).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(page.locator(".compare-header-title").nth(index)).toHaveText(name);
  }
}

async function expectProductsQuery(page, slugs) {
  await expect(page).toHaveURL(new RegExp(`products=${slugs.join("(?:,|%2C)")}(?:$|&)`));
}

async function expectDesktopMobileDesktopSelection(page, { preset, titles, slugs }) {
  await page.setViewportSize({ width: 1440, height: 900 });
  if (preset) {
    await page.goto("/compare");
    await waitForCompare(page);
    await page.getByRole("button", { name: preset }).click();
  } else {
    await page.goto(`/compare?products=${slugs.join(",")}`);
    await waitForCompare(page);
  }

  await expectVisibleCompareTitles(page, titles);
  await expectProductsQuery(page, slugs);
  if (preset) {
    await expect(page.getByRole("button", { name: preset })).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.locator(".compare-slot")).toHaveCount(3);

  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".compare-slot")).toHaveCount(2);
  await expectVisibleCompareTitles(page, titles.slice(0, 2));
  await expectProductsQuery(page, slugs);
  if (preset) {
    await expect(page.getByRole("button", { name: preset })).toHaveAttribute("aria-pressed", "true");
  }
  await expectEqualProductColumnWidths(page);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator(".compare-slot")).toHaveCount(3);
  await expectVisibleCompareTitles(page, titles);
  await expectProductsQuery(page, slugs);
  if (preset) {
    await expect(page.getByRole("button", { name: preset })).toHaveAttribute("aria-pressed", "true");
  }
  await expectEqualProductColumnWidths(page);
}

test("desktop to mobile to desktop resize keeps the MacBooks preset selection", async ({ page }) => {
  const errors = collectPageErrors(page);
  await expectDesktopMobileDesktopSelection(page, {
    preset: "MacBooks",
    titles: ["MacBook Air 13-inch (M5)", "MacBook Air 15-inch (M5)", "MacBook Pro 14-inch (M6)"],
    slugs: ["macbook-air-13-inch-m5", "macbook-air-15-inch-m5", "macbook-pro-14-inch-m6"],
  });
  await expect(page.locator(".compare-header-title", { hasText: "iMac 24-inch (M6)" })).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("desktop to mobile to desktop resize keeps the iPads preset selection", async ({ page }) => {
  const errors = collectPageErrors(page);
  await expectDesktopMobileDesktopSelection(page, {
    preset: "iPads",
    titles: ["iPad Air 11-inch (M4)", "iPad Pro 11-inch (M5)", "iPad (A16)"],
    slugs: ["ipad-air-11-inch-m4", "ipad-pro-11-inch-m5", "ipad-a16"],
  });
  await expect(page.locator(".compare-header-title", { hasText: "iPad mini (A20 Pro)" })).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("desktop to mobile to desktop resize keeps a custom three-product selection", async ({ page }) => {
  const errors = collectPageErrors(page);
  await expectDesktopMobileDesktopSelection(page, {
    titles: ["iPhone 17 Pro", "iPhone 17 Pro Max", "iPhone Air"],
    slugs: ["iphone-17-pro", "iphone-17-pro-max", "iphone-air"],
  });
  await expect(page.locator(".compare-header-title", { hasText: "iPhone 18 Pro" })).toHaveCount(0);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("opening a three-product compare URL on mobile preserves the hidden third product", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/compare?products=iphone-17-pro,iphone-17-pro-max,iphone-air");
  await waitForCompare(page);
  await expectVisibleCompareTitles(page, ["iPhone 17 Pro", "iPhone 17 Pro Max"]);
  await expectProductsQuery(page, ["iphone-17-pro", "iphone-17-pro-max", "iphone-air"]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expectVisibleCompareTitles(page, ["iPhone 17 Pro", "iPhone 17 Pro Max", "iPhone Air"]);
  await expectProductsQuery(page, ["iphone-17-pro", "iphone-17-pro-max", "iphone-air"]);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("a two-product compare URL still fills column 3 on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare?products=iphone-17,iphone-16");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title").nth(0)).toHaveText("iPhone 17");
  await expect(page.locator(".compare-header-title").nth(1)).toHaveText("iPhone 16");
  await expect(page).toHaveURL(/products=iphone-17(?:,|%2C)iphone-16(?:,|%2C)/);
});

test("mobile picker swaps a hidden third product instead of creating duplicate columns", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare?products=iphone-17-pro,iphone-17-pro-max,iphone-air");
  await waitForCompare(page);
  await expectVisibleCompareTitles(page, ["iPhone 17 Pro", "iPhone 17 Pro Max", "iPhone Air"]);

  await page.setViewportSize({ width: 390, height: 844 });
  await expectVisibleCompareTitles(page, ["iPhone 17 Pro", "iPhone 17 Pro Max"]);
  await page.locator(".compare-slot-trigger").nth(0).click();
  await page.locator("#compare-picker-search").fill("iPhone Air");
  await page.getByRole("option", { name: "iPhone Air iPhone Air" }).click();
  await expectVisibleCompareTitles(page, ["iPhone Air", "iPhone 17 Pro Max"]);
  await expectProductsQuery(page, ["iphone-air", "iphone-17-pro-max", "iphone-17-pro"]);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expectVisibleCompareTitles(page, ["iPhone Air", "iPhone 17 Pro Max", "iPhone 17 Pro"]);
  await expectProductsQuery(page, ["iphone-air", "iphone-17-pro-max", "iphone-17-pro"]);
  const titles = await page.locator(".compare-header-title").allTextContents();
  expect(new Set(titles).size).toBe(3);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("product modal Compare button preselects that product", async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto("/product/iphone-17");
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 17" })).toBeVisible();
  await dialog.getByRole("link", { name: "Compare" }).click();
  await waitForCompare(page);
  await expect(page.locator(".compare-slot-trigger").nth(0)).toHaveText("iPhone 17");
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-slot")).toHaveCount(3);
  await expectNoCompareSlotControls(page);
  await page.locator(".compare-slot-trigger").nth(1).click();
  await page.locator("#compare-picker-search").fill("MacBook Air 13");
  await page.locator(".compare-picker-option", { hasText: "MacBook Air 13-inch (M5)" }).click();
  await expect(page.locator(".compare-header-title", { hasText: "MacBook Air 13-inch (M5)" })).toBeVisible();
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expectNoHorizontalOverflow(page);
  expect(errors, errors.join("\n")).toEqual([]);
});

test("product titles open the modal without resetting the comparison", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare?products=iphone-17,iphone-air");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await page.locator(".compare-header-title", { hasText: "iPhone 17" }).click();
  await expect(page).toHaveURL(/\/compare\/product\/iphone-17\?products=/);
  await expect(page.getByRole("dialog").getByRole("heading", { name: "iPhone 17" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/\/compare\?products=/);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.locator(".compare-header-title", { hasText: "iPhone Air" })).toBeVisible();
});

test("compare keeps a shareable products URL without a Copy link button", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/compare?products=iphone-17,iphone-air");
  await waitForCompare(page);
  await expect(page.locator(".compare-header-title")).toHaveCount(3);
  await expect(page.getByRole("button", { name: "Copy link" })).toHaveCount(0);
  await expect(page.locator(".compare-toolbar")).toHaveCount(0);
  await expect(page).toHaveURL(/\/compare\?products=iphone-17(?:,|%2C)iphone-air(?:,|%2C)/);
});

const viewports = [
  { name: "mobile", width: 390, height: 844 },
  { name: "desktop", width: 1440, height: 900 },
];

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`compare ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("layout, overflow, WCAG AA, and screenshots", async ({ page }) => {
        const errors = collectPageErrors(page);
        await page.goto("/compare?products=iphone-17,iphone-16");
        await waitForCompare(page);
        await expect(page.locator(".compare-header-price", { hasText: "From $929" })).toBeVisible();
        await expect(page.locator(".compare-header-price", { hasText: "From $829" })).toBeVisible();
        await expect(page.locator(".compare-header-price").first()).toHaveCSS("font-weight", "400");
        await expect(page.locator(".compare-header-card .product-availability-badge")).toHaveCount(0);
        await expect(page.locator(".compare-header-card .product-status-label")).toHaveCount(0);
        await expect(page.locator(".compare-slot-trigger-chevron")).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expect(page.locator(".compare-header-title")).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expect(page.locator(".compare-slot")).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expectEqualProductColumnWidths(page);
        await expectPickerColumnsAlignWithTable(page);
        await expectDropdownTriggerGap(page);
        await expectNoCompareSlotControls(page);
        await expect(page.getByText("Swipe to see 3rd product →")).toHaveCount(0);
        await expectNoClippedCompareContent(page);
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);

        if (viewport.name === "desktop" && colorScheme === "light") {
          await page.screenshot({ path: `${ARTIFACTS}/compare-desktop-light.png`, fullPage: true });
        }
        if (viewport.name === "mobile" && colorScheme === "dark") {
          await page.screenshot({ path: `${ARTIFACTS}/compare-mobile-dark.png`, fullPage: true });
        }

        await page.goto("/compare?products=iphone-17,iphone-16,iphone-air");
        await waitForCompare(page);
        await expect(page.locator(".compare-header-title")).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expectEqualProductColumnWidths(page);
        await expectPickerColumnsAlignWithTable(page);
        await expectDropdownTriggerGap(page);
        await expectNoCompareSlotControls(page);
        await expectNoClippedCompareContent(page);
        await expectNoHorizontalOverflow(page);

        if (viewport.name === "desktop" && colorScheme === "dark") {
          await page.screenshot({ path: `${ARTIFACTS}/compare-desktop-dark-three.png`, fullPage: true });
        }
        if (viewport.name === "mobile" && colorScheme === "light") {
          await page.screenshot({ path: `${ARTIFACTS}/compare-mobile-light.png`, fullPage: true });
        }

        expect(errors, errors.join("\n")).toEqual([]);
      });
    });
  }
}

test("trailing slash compare route resolves", async ({ page }) => {
  await page.goto("/compare/");
  await expect(page).toHaveURL(/\/compare(\?products=.*)?$/);
  await waitForCompare(page);
});

for (const viewport of viewports) {
  for (const colorScheme of ["light", "dark"]) {
    test.describe(`compare pills ${viewport.name} ${colorScheme}`, () => {
      test.use({
        viewport: { width: viewport.width, height: viewport.height },
        colorScheme,
      });

      test("status and Buyer's Guide pills hug their text", async ({ page }) => {
        const errors = collectPageErrors(page, { includeNetwork: true });
        await page.goto("/compare?products=iphone-18,iphone-16");
        await waitForCompare(page);
        await expect(page.locator(".compare-header-title")).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expect(page.locator(".compare-header-title", { hasText: "iPhone 18" })).toBeVisible();
        await expect(page.locator(".compare-header-title", { hasText: "iPhone 16" })).toBeVisible();

        const rumoredHeader = page.locator(".compare-header-card", { hasText: "iPhone 18" });
        const olderHeader = page.locator(".compare-header-card", { hasText: "iPhone 16" });
        await expect(rumoredHeader.locator(".product-status-label")).toHaveCount(0);
        await expect(rumoredHeader.locator(".compare-header-price")).toHaveCount(0);
        await expect(olderHeader.locator(".product-availability-badge")).toHaveCount(0);
        await expect(olderHeader.locator(".compare-header-price")).toBeVisible();

        const guideSection = page.locator(".compare-section", {
          has: page.getByRole("heading", { name: "Buyer's Guide" }),
        });
        const guideCells = guideSection.locator(".compare-spec-cell");
        await expect(guideCells).toHaveCount(viewport.name === "desktop" ? 3 : 2);
        await expectPillHugsText(guideCells.nth(0).locator(".verdict-pill"), guideCells.nth(0));
        await expectPillHugsText(guideCells.nth(1).locator(".verdict-pill"), guideCells.nth(1));
        await expect(guideCells.nth(0).locator(".verdict-pill")).toHaveText("Rumored");
        await expect(guideCells.nth(1).locator(".verdict-pill")).toHaveText("Newer model out");

        await expectEqualProductColumnWidths(page);
        await expectNoClippedCompareContent(page);
        await expectNoHorizontalOverflow(page);
        await page.screenshot({
          path: `${ARTIFACTS}/compare-pills-${viewport.name}-${colorScheme}.png`,
          fullPage: true,
        });
        expect(errors, errors.join("\n")).toEqual([]);
      });
    });
  }
}
