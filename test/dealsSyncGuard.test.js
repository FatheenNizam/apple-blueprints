import test from "node:test";
import assert from "node:assert/strict";
import { assertSafeToReplace, fetchWithRetry, syncDeals } from "../scripts/sync-deals.mjs";

const reply = (status, body = "") => ({ ok: status < 400, status, url: "", text: async () => body });
const active = (n) => Array.from({ length: n }, () => ({ status: "active", retailerId: "apple-refurbished-us" }));
const fast = { delayMs: 1 };

test("retries a brief outage and recovers", async () => {
  let calls = 0;
  const page = await fetchWithRetry("https://x.test", async () => {
    calls += 1;
    if (calls === 1) throw new Error("network down");
    return calls === 2 ? reply(503) : reply(200, "ok");
  }, fast);
  assert.equal(page.text, "ok");
  assert.equal(calls, 3);
});

test("does not retry a plain 404", async () => {
  let calls = 0;
  await fetchWithRetry("https://x.test", async () => (calls++, reply(404)), fast);
  assert.equal(calls, 1);
});

test("refuses to replace deals after a large drop or an unread category", () => {
  assert.throws(() => assertSafeToReplace(active(100), active(59)), /fell from 100 to 59/);
  assert.throws(() => assertSafeToReplace(active(100), active(100), ["mac (HTTP 503)"]), /could not read mac/);
  assert.doesNotThrow(() => assertSafeToReplace(active(100), active(60)));
  assert.doesNotThrow(() => assertSafeToReplace(active(5), []));
  assert.doesNotThrow(() => assertSafeToReplace(active(100), [], [], { DEALS_ALLOW_LARGE_DROP: "true" }));
});

test("a full Apple outage fails the sync instead of emptying the deals page", async () => {
  await assert.rejects(
    syncDeals({ fetchImpl: async () => reply(503), env: {}, writeFiles: false, retry: fast }),
    /Kept the previous deals/,
  );
});

test("an Apple page redesign (no listings found) also keeps the previous deals", async () => {
  await assert.rejects(
    syncDeals({ fetchImpl: async () => reply(200, "<html></html>"), env: {}, writeFiles: false, retry: fast }),
    /fell from/,
  );
});
