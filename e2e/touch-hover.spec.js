import { expect, test } from "@playwright/test";

test("every hover style is limited to devices that can hover", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(() => {
    const unguarded = [];
    let total = 0;
    const walk = (rules, guarded) => {
      for (const rule of rules) {
        if (rule.selectorText?.includes(":hover")) {
          total += 1;
          if (!guarded) unguarded.push(rule.selectorText);
        }
        if (rule.cssRules) walk(rule.cssRules, guarded || /\(hover: hover\)/.test(rule.conditionText || ""));
      }
    };
    for (const sheet of document.styleSheets) {
      if (sheet.href?.startsWith(location.origin)) walk(sheet.cssRules, false);
    }
    return { total, unguarded };
  });
  expect(result.total).toBeGreaterThan(20);
  expect(result.unguarded).toEqual([]);
});
