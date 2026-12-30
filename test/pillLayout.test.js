import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function ruleBody(scss, selector) {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = scss.match(new RegExp(`${escaped}\\s*\\{([\\s\\S]*?)\\n\\}`));
  assert.ok(match, `missing ${selector} rule`);
  return match[1];
}

test("status, availability, and verdict pills size to their text", async () => {
  const scss = await readFile(join(root, "src/index.scss"), "utf8");

  for (const selector of [
    ".product-status-label",
    ".product-availability-pills",
    ".product-availability-badge",
    ".verdict-pill",
  ]) {
    const body = ruleBody(scss, selector);
    assert.match(body, /width:\s*fit-content/);
    assert.match(body, /max-width:\s*100%/);
  }
});

test("compare Buyer's Guide pills stay left-aligned and hug their labels", async () => {
  const scss = await readFile(join(root, "src/index.scss"), "utf8");
  const comparePillRule = scss.match(/\.compare-guide-cell \.verdict-pill\s*\{([\s\S]*?)\n\}/);

  assert.ok(comparePillRule, "missing compare pill sizing rule");
  assert.match(comparePillRule[1], /align-self:\s*flex-start/);
  assert.match(comparePillRule[1], /width:\s*fit-content/);
  assert.match(comparePillRule[1], /max-width:\s*100%/);
});

test("compare picker labels truncate with an ellipsis", async () => {
  const scss = await readFile(join(root, "src/index.scss"), "utf8");
  const trigger = scss.match(/\.compare-slot-trigger\s*\{([\s\S]*?)\n\}/g)?.at(-1) ?? "";
  const label = ruleBody(scss, ".compare-slot-trigger-label");
  const chevron = ruleBody(scss, ".compare-slot-trigger-chevron");

  assert.match(trigger, /display:\s*flex/);
  assert.match(trigger, /justify-content:\s*space-between/);
  assert.match(trigger, /gap:\s*8px/);
  assert.match(trigger, /overflow:\s*hidden/);
  assert.match(label, /min-width:\s*0/);
  assert.match(label, /overflow:\s*hidden/);
  assert.match(label, /text-overflow:\s*ellipsis/);
  assert.match(label, /white-space:\s*nowrap/);
  assert.match(chevron, /flex-shrink:\s*0/);
});

test("headings are semi-bold, other text inherits, and the site uses the system font", async () => {
  const scss = await readFile(join(root, "src/index.scss"), "utf8");

  // Medium weight is for product prices and the recommendation on the product card; badges elsewhere are regular.
  assert.doesNotMatch(scss, /font-weight:(?!\s*(inherit|500|600);)/);
  assert.equal(scss.match(/font-weight:\s*500;/g).length, 2);
  assert.match(scss, /\n\.price-amount,\n\.deals-reference-price \{\s*font-weight: 500;/);
  assert.match(scss, /\n\.verdict-pill \{[^}]*font-weight: inherit;/);
  assert.match(scss, /\n\.release-cycle-verdict \.verdict-pill \{[^}]*font-weight: 500;/);
  // Headings, product names on cards and the labels of an article's TL;DR.
  assert.equal(scss.match(/font-weight:\s*600;/g).length, 3);
  assert.match(scss, /@mixin card-title \{\s*font-weight: 600;/);
  assert.match(scss, /\.news-tldr \{[\s\S]*?button \{[^}]*font-weight: 600;/);
  assert.match(scss, /\nh1,\nh2,\nh3,\nh4 \{[^}]*font-weight: 600;/);
  assert.doesNotMatch(scss, /--heading-[a-z]+-tracking:\s*-/);
  assert.match(scss, /\nth,\nstrong,\nb \{\s*font-weight: inherit;/);
  assert.doesNotMatch(scss, /h[1-6],\nth,/);
  assert.match(scss, /--font-body:\s*system-ui, sans-serif/);
  assert.match(scss, /--font-heading:\s*system-ui, sans-serif/);
});
