import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync } from "node:fs";

import { GUIDES, getGuidePaths } from "../src/guideData.js";
import { getRouteSeo, isKnownAppPath } from "../src/seo.js";

const products = new Set(readdirSync("content/entries/product").map((file) => file.replace(/\.json$/, "")));

test("every comparison names two real products and fills both columns", () => {
  for (const guide of GUIDES) {
    assert.equal(guide.products.length, 2, guide.slug);
    for (const slug of guide.products) assert.ok(products.has(slug), `${guide.slug}: ${slug}`);
    assert.equal(guide.names.length, 2);
    assert.equal(guide.reasons.length, 2);
    for (const [label, values] of guide.rows) assert.equal(values.length, 2, `${guide.slug}: ${label}`);
    // Prices come from the catalog, so none may be typed into the words.
    assert.doesNotMatch(JSON.stringify(guide), /\$\d/, guide.slug);
  }
});

test("guide addresses are real pages with their own titles", () => {
  const titles = getGuidePaths().map((path) => {
    assert.equal(isKnownAppPath(path), true, path);
    assert.equal(getRouteSeo({ pathname: path }).canonicalUrl, `https://appleblueprints.com${path}`);
    return getRouteSeo({ pathname: path }).title;
  });
  assert.equal(new Set(titles).size, titles.length);
  assert.equal(isKnownAppPath("/guides/no-such-guide"), false);
});
