import assert from "node:assert/strict";
import test from "node:test";
import {
  SCROLL_HASH,
  SCROLL_NONE,
  SCROLL_PRESERVE,
  SCROLL_RESET,
  findHashTarget,
  getBasePageRoute,
  getHashTargetId,
  getScrollRestorationAction,
} from "../src/scrollRestoration.js";

test("base page routes strip product modal segments", () => {
  assert.equal(getBasePageRoute("/"), "/");
  assert.equal(getBasePageRoute("/explore"), "/explore");
  assert.equal(getBasePageRoute("/explore/"), "/explore");
  assert.equal(getBasePageRoute("/buyers-guide"), "/buyers-guide");
  assert.equal(getBasePageRoute("/buyers-guide/"), "/buyers-guide");
  assert.equal(getBasePageRoute("/product/iphone-18-pro"), "/timeline");
  assert.equal(getBasePageRoute("/explore/product/iphone-18-pro"), "/explore");
  assert.equal(getBasePageRoute("/compare"), "/compare");
  assert.equal(getBasePageRoute("/compare/product/iphone-17"), "/compare");
  assert.equal(getBasePageRoute("/deals"), "/deals");
  assert.equal(getBasePageRoute("/deals/product/macbook-air-13-inch-m5"), "/deals");
  assert.equal(getBasePageRoute("/buyers-guide/product/iphone-18-pro"), "/buyers-guide");
  assert.equal(getBasePageRoute("/news"), "/news");
  assert.equal(getBasePageRoute("/missing-page"), "/missing-page");
});

test("top-level page changes reset scroll", () => {
  assert.equal(getScrollRestorationAction({ pathname: "/explore" }, { pathname: "/" }), SCROLL_RESET);
  assert.equal(getScrollRestorationAction({ pathname: "/explore" }, { pathname: "/buyers-guide" }), SCROLL_RESET);
  assert.equal(getScrollRestorationAction({ pathname: "/" }, { pathname: "/explore" }), SCROLL_RESET);
  assert.equal(getScrollRestorationAction({ pathname: "/" }, { pathname: "/buyers-guide" }), SCROLL_RESET);
  assert.equal(getScrollRestorationAction({ pathname: "/buyers-guide" }, { pathname: "/" }), SCROLL_RESET);
  assert.equal(getScrollRestorationAction({ pathname: "/buyers-guide" }, { pathname: "/explore" }), SCROLL_RESET);
  assert.equal(
    getScrollRestorationAction({ pathname: "/explore/product/iphone-18-pro" }, { pathname: "/buyers-guide" }),
    SCROLL_RESET,
  );
  assert.equal(
    getScrollRestorationAction({ pathname: "/explore" }, { pathname: "/product/iphone-18-pro" }),
    SCROLL_RESET,
  );
  assert.equal(
    getScrollRestorationAction({ pathname: "/product/iphone-18-pro" }, { pathname: "/explore" }),
    SCROLL_RESET,
  );
});

test("product modal open, close, and sibling switches preserve scroll on the same base page", () => {
  assert.equal(
    getScrollRestorationAction({ pathname: "/explore" }, { pathname: "/explore/product/iphone-18-pro" }),
    SCROLL_PRESERVE,
  );
  assert.equal(
    getScrollRestorationAction(
      { pathname: "/explore/product/iphone-18-pro" },
      { pathname: "/explore/product/mac-mini-m6-m5-pro" },
    ),
    SCROLL_PRESERVE,
  );
  assert.equal(
    getScrollRestorationAction({ pathname: "/explore/product/iphone-18-pro" }, { pathname: "/explore" }),
    SCROLL_PRESERVE,
  );
  assert.equal(getScrollRestorationAction({ pathname: "/timeline" }, { pathname: "/product/iphone-18-pro" }), SCROLL_PRESERVE);
  assert.equal(
    getScrollRestorationAction({ pathname: "/product/iphone-18-pro" }, { pathname: "/product/iphone-18" }),
    SCROLL_PRESERVE,
  );
  assert.equal(getScrollRestorationAction({ pathname: "/product/iphone-18-pro" }, { pathname: "/timeline" }), SCROLL_PRESERVE);
  assert.equal(
    getScrollRestorationAction({ pathname: "/buyers-guide" }, { pathname: "/buyers-guide/product/iphone-18-pro" }),
    SCROLL_PRESERVE,
  );
  assert.equal(
    getScrollRestorationAction(
      { pathname: "/buyers-guide/product/iphone-18-pro" },
      { pathname: "/buyers-guide/product/iphone-18" },
    ),
    SCROLL_PRESERVE,
  );
  assert.equal(
    getScrollRestorationAction({ pathname: "/buyers-guide/product/iphone-18-pro" }, { pathname: "/buyers-guide" }),
    SCROLL_PRESERVE,
  );
});

test("hash navigation targets the fragment instead of forcing the top", () => {
  assert.equal(
    getScrollRestorationAction({ pathname: "/explore" }, { pathname: "/buyers-guide", hash: "#mac" }),
    SCROLL_HASH,
  );
  assert.equal(
    getScrollRestorationAction({ pathname: "/buyers-guide" }, { pathname: "/buyers-guide", hash: "#iphone" }),
    SCROLL_HASH,
  );
  assert.equal(getScrollRestorationAction({ pathname: "/" }, { pathname: "/", hash: "#top" }), SCROLL_HASH);
  assert.equal(getScrollRestorationAction(null, { pathname: "/buyers-guide", hash: "#mac" }), SCROLL_HASH);
  assert.equal(getScrollRestorationAction(null, { pathname: "/explore" }), SCROLL_NONE);
  assert.equal(
    getScrollRestorationAction({ pathname: "/buyers-guide", hash: "#mac" }, { pathname: "/buyers-guide" }),
    SCROLL_PRESERVE,
  );
});

test("hash helpers resolve decoded ids and buyer's guide aliases", () => {
  assert.equal(getHashTargetId("#mac"), "mac");
  assert.equal(getHashTargetId("#iPhone%20Air"), "iPhone Air");

  const nodes = {
    mac: { id: "mac" },
    "buy-guide-iphone": { id: "buy-guide-iphone" },
  };
  const fakeDocument = {
    getElementById(id) {
      return nodes[id] ?? null;
    },
    querySelector() {
      return null;
    },
  };

  assert.equal(findHashTarget("#mac", fakeDocument), nodes.mac);
  assert.equal(findHashTarget("#iphone", fakeDocument), nodes["buy-guide-iphone"]);
  assert.equal(findHashTarget("#missing", fakeDocument), null);
});
