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

async function expectTimelineLabelsFit(page) {
  const report = await page.locator(".release-cycle").evaluate((card) => {
    const cardBox = card.getBoundingClientRect();
    const labels = [...card.querySelectorAll(".release-timeline-label")].map((label) => {
      const box = label.getBoundingClientRect();
      return {
        text: label.textContent.replace(/\s+/g, " ").trim(),
        left: box.left,
        right: box.right,
        top: box.top,
        bottom: box.bottom,
        width: box.width,
        height: box.height,
        overflow: label.scrollWidth - label.clientWidth,
      };
    });

    const overlaps = [];
    for (let i = 0; i < labels.length; i += 1) {
      const current = labels[i];
      if (current.left < cardBox.left - 1 || current.right > cardBox.right + 1) {
        overlaps.push(`${current.text} clips the card`);
      }
      if (current.overflow > 1) {
        overlaps.push(`${current.text} is clipped`);
      }
      for (let j = i + 1; j < labels.length; j += 1) {
        const other = labels[j];
        const horizontal = current.left < other.right - 1 && current.right > other.left + 1;
        const vertical = current.top < other.bottom - 1 && current.bottom > other.top + 1;
        if (horizontal && vertical) {
          overlaps.push(`${current.text} overlaps ${other.text}`);
        }
      }
    }

    return { labels, overlaps };
  });

  expect(report.overlaps, JSON.stringify(report, null, 2)).toEqual([]);
}

test.beforeAll(() => {
  fs.mkdirSync(ARTIFACTS, { recursive: true });
});

for (const colorScheme of ["light", "dark"]) {
  for (const viewport of [
    { name: "desktop", width: 1440, height: 1100 },
    { name: "mobile", width: 390, height: 844 },
  ]) {
    test(`${viewport.name} ${colorScheme} status, age, and timeline stay consistent`, async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.setViewportSize({ width: viewport.width, height: viewport.height });

      await page.goto("/product/iphone-16");
      const superseded = page.getByRole("dialog");
      await expect(superseded.getByRole("heading", { name: "iPhone 16" })).toBeVisible();
      await expect(superseded.locator(".product-availability-badge")).toHaveCount(2);
      await expect(superseded.locator(".product-availability-badge").nth(0)).toContainText("Available");
      await expect(superseded.locator(".product-availability-badge").nth(0)).toHaveClass(/is-current/);
      await expect(
        superseded.locator(".product-availability-badge").nth(0).locator(".product-status-dot"),
      ).toBeVisible();
      await expect(superseded.locator(".product-availability-badge").nth(1)).toContainText("Older gen");
      await expect(superseded.locator(".product-availability-badge").nth(1)).toHaveClass(/is-older-gen/);
      await expect(superseded.locator(".product-availability-badge").nth(1).locator(".product-status-dot")).toHaveCount(
        0,
      );
      await expect(superseded.locator(".product-availability-pills")).not.toContainText("Previous model");
      await expect(superseded.getByRole("heading", { name: "Newer model out" })).toBeVisible();
      await expect(superseded.locator(".release-cycle-metric-value")).toHaveText("2 years, 3 months");
      await expect(superseded.locator(".product-facts-table")).toContainText("Available · Older gen");
      await expect(superseded.locator(".product-facts-table")).not.toContainText("Available · Latest model");
      await expect(superseded.getByRole("button", { name: "Copy link" })).toBeVisible();
      await expect(superseded.locator("#suggest-button")).toBeVisible();
      await expect(superseded.locator(".product-hero-date")).toHaveText("Released September 20, 2024");
      if (viewport.name === "mobile") {
        await expect(superseded.getByRole("link", { name: /^Previous model/ })).toBeVisible();
        await expect(superseded.getByRole("link", { name: /^Next model/ })).toBeVisible();
      }
      await expectTimelineLabelsFit(page);
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);

      for (const slug of ["macbook-pro-14-inch-m5-pro-m5-max", "macbook-pro-16-inch-m5-pro-m5-max"]) {
        await page.goto(`/product/${slug}`);
        const macbook = page.getByRole("dialog");
        await expect(macbook.locator(".product-availability-badge")).toHaveCount(2);
        await expect(macbook.locator(".product-availability-badge").nth(0)).toContainText("Available");
        await expect(macbook.locator(".product-availability-badge").nth(1)).toContainText("Older gen");
        await expect(macbook.locator(".product-availability-badge").nth(1)).toHaveClass(/is-older-gen/);
        await expect(
          macbook.locator(".product-availability-badge").nth(0).locator(".product-status-dot"),
        ).toBeVisible();
        await expect(macbook.locator(".product-availability-badge").nth(1).locator(".product-status-dot")).toHaveCount(
          0,
        );
        await expect(macbook.getByRole("heading", { name: "Newer model out" })).toBeVisible();
        await expectNoHorizontalOverflow(page);
        await expectNoAxeViolations(page);
      }

      await page.goto("/product/iphone-17");
      const latest = page.getByRole("dialog");
      await expect(latest.getByRole("heading", { name: "iPhone 17" })).toBeVisible();
      await expect(latest.locator(".product-availability-badge")).toHaveCount(2);
      await expect(latest.locator(".product-availability-badge").nth(0)).toContainText("Available");
      await expect(latest.locator(".product-availability-badge").nth(1)).toContainText("Latest model");
      await expect(latest.locator(".product-availability-badge").nth(1)).toHaveClass(/is-latest/);
      await expect(latest.getByRole("heading", { name: "Newer model out" })).toHaveCount(0);
      await expect(latest.locator(".release-cycle-metric-value")).toHaveText("1 year, 3 months");
      await expectTimelineLabelsFit(page);
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);

      await page.goto("/product/airpods-max-2");
      const airpods = page.getByRole("dialog");
      await expect(airpods.locator(".product-availability-badge")).toHaveCount(2);
      await expect(airpods.locator(".product-availability-badge").nth(1)).toContainText("Latest model");
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);

      await page.goto("/product/iphone-18");
      const rumored = page.getByRole("dialog");
      await expect(rumored.locator(".product-status-label")).toContainText("Rumored");
      await expect(rumored.locator(".product-availability-badge")).toHaveCount(0);
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);

      await page.goto("/product/iphone-15");
      const older = page.getByRole("dialog");
      await expect(older.locator(".product-availability-badge")).toContainText("Discontinued");
      await expect(older.getByRole("heading", { name: "Newer model out" })).toBeVisible();
      await expect(older.locator(".release-cycle-metric-value")).toHaveText("3 years, 3 months");
      await expect(older.locator(".release-timeline-detail, .release-timeline")).toContainText("Sep 2024");
      await expectTimelineLabelsFit(page);
      await expectNoHorizontalOverflow(page);
      await expectNoAxeViolations(page);
    });
  }
}

test("Buyer's Guide cards hide Available and Latest model while other pages keep them", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/buyers-guide");
  await page.getByRole("heading", { name: "Buyer's Guide" }).waitFor();

  const iphone17 = page.locator('.buy-guide-row[href="/buyers-guide/product/iphone-17"]');
  await expect(iphone17).toBeVisible();
  await expect(iphone17.getByText("From $929")).toBeVisible();
  await expect(iphone17.locator(".verdict-pill")).toBeVisible();
  await expect(iphone17.locator(".product-availability-badge")).toHaveCount(0);
  await expect(iphone17.getByText("Available", { exact: true })).toHaveCount(0);
  await expect(iphone17.getByText("Latest model", { exact: true })).toHaveCount(0);

  const iphoneSe = page.locator('.buy-guide-row[href="/buyers-guide/product/iphone-se-3rd-generation"]');
  await expect(iphoneSe.locator(".product-availability-badge")).toHaveCount(1);
  await expect(iphoneSe.locator(".product-availability-badge")).toContainText("Discontinued");

  await iphone17.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByRole("heading", { name: "iPhone 17" })).toBeVisible();
  await expect(dialog.locator(".product-availability-badge")).toHaveCount(2);
  await expect(dialog.locator(".product-availability-badge").nth(0)).toContainText("Available");
  await expect(dialog.locator(".product-availability-badge").nth(1)).toContainText("Latest model");

  await page.goto("/explore");
  const exploreIphone = page.locator('#explore-available a[href="/explore/product/iphone-17"]');
  await expect(exploreIphone.locator(".product-availability-badge")).toHaveCount(2);
  await expect(exploreIphone.locator(".product-availability-badge").nth(0)).toContainText("Available");
  await expect(exploreIphone.locator(".product-availability-badge").nth(1)).toContainText("Latest model");
});

test("every published product keeps badge and Buyer's Guide verdict aligned", async ({ page }) => {
  test.setTimeout(300000);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/timeline");
  await page.locator('a[href^="/product/"]').first().waitFor();
  const slugs = await page
    .locator('a[href^="/product/"]')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute("href").replace("/product/", "")))]);
  expect(slugs.length).toBeGreaterThan(150);

  for (const slug of slugs) {
    await page.goto(`/product/${slug}`);
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    const badge = dialog
      .locator(".product-availability-pills, .product-availability-badge, .product-status-label")
      .first();
    const badgeText = ((await badge.count()) > 0 ? await badge.innerText() : "").replace(/\s+/g, " ").trim();
    const verdict = dialog.locator(".release-cycle-verdict");
    const verdictText = (await verdict.count()) > 0 ? (await verdict.innerText()).trim() : "";
    expect(badgeText.includes("Latest model") && verdictText === "Newer model out").toBeFalsy();
    expect(badgeText).not.toMatch(/Previous model/);
    if (verdictText === "Newer model out") {
      expect(badgeText).not.toMatch(/Latest model/);
    }
    await expectNoHorizontalOverflow(page);
  }
});
