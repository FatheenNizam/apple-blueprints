import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

// The Deals "Sort" box was blank in Safari dark mode: the page never declared that it supports dark.
test("native controls follow the system's light or dark mode", () => {
  const scss = fs.readFileSync(new URL("../src/index.scss", import.meta.url), "utf8");
  assert.match(scss, /:root \{[^}]*color-scheme: light dark;/);
});
