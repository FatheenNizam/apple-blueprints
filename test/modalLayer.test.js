import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";

const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");

// In Safari the invisible pop-up layer stayed on top after closing and blocked every click.
test("the pop-up layer is shown and hidden explicitly, not with :has(*)", () => {
  assert.doesNotMatch(read("../src/index.scss"), /&:has\(\*\)/);
  const modal = read("../src/Modal.jsx");
  assert.match(modal, /classList\.add\("is-open"\)/);
  assert.match(modal, /classList\.remove\("is-open"\)/);
});
