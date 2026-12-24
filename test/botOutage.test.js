import assert from "node:assert/strict";
import test from "node:test";
import { isOutage } from "../scripts/apple-news-bot.mjs";

test("only temporary service problems are treated as an outage", () => {
  assert.equal(isOutage(Object.assign(new Error("busy"), { status: 503 })), true);
  assert.equal(isOutage(new TypeError("fetch failed")), true);
  assert.equal(isOutage(Object.assign(new Error("bad key"), { status: 403 })), false);
  assert.equal(isOutage(new TypeError("x is not a function")), false);
});
