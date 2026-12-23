import assert from "node:assert/strict";
import test from "node:test";
import { getMenuItems } from "../src/menuItems.js";

const fallback = [{ title: "Timeline", url: "/" }];
const entry = (title, url) => ({ fields: { title, url } });

test("keeps Contentful names and order, and does not re-add removed items", () => {
  assert.deepEqual(getMenuItems([entry("Offers", "/deals"), entry("Home", "/")], fallback), [
    { title: "Offers", url: "/deals" },
    { title: "Home", url: "/" },
  ]);
});

test("uses the built-in menu only when Contentful has no usable items", () => {
  assert.equal(getMenuItems(undefined, fallback), fallback);
  assert.equal(getMenuItems([entry("", "/"), entry("No link", "")], fallback), fallback);
});

test("leaves out items with Show in menu switched off, even if all are off", () => {
  const hidden = { fields: { title: "Compare", url: "/compare", showInMenu: false } };
  assert.deepEqual(getMenuItems([entry("Home", "/"), hidden], fallback), [{ title: "Home", url: "/" }]);
  assert.deepEqual(getMenuItems([hidden], fallback), []);
});

test("a Timeline entry still pointing at the root goes to /timeline, a Home entry stays", () => {
  const entry = (title, url) => ({ fields: { title, url } });
  assert.deepEqual(getMenuItems([entry("Home", "/"), entry("Timeline", "/")], []), [
    { title: "Home", url: "/" },
    { title: "Timeline", url: "/timeline" },
  ]);
});
