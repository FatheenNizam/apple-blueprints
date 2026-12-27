import assert from "node:assert/strict";
import test from "node:test";
import { dateFingerprints, fingerprint, loadPrevious, VERSION } from "../scripts/build-freshness.mjs";
import { loadContent } from "../scripts/content-store.mjs";

const content = loadContent();
const deal = {
  dealId: "a",
  productSlug: "macbook-neo",
  retailerId: "apple-refurbished-us",
  currentPrice: 500,
  referencePrice: 600,
  status: "active",
  inStock: true,
  verifiedAt: "2026-01-01T00:00:00Z",
};
const NOW = "2030-01-01T00:00:00.000Z";
const LATER = "2030-02-02T00:00:00.000Z";
const print = (deals, from = content) => fingerprint({ content: from, deals });
const first = dateFingerprints(print([deal]), null, NOW);

test("a price check that finds nothing new moves no date", () => {
  const checked = { ...deal, verifiedAt: "2026-06-06T00:00:00Z" };
  assert.deepEqual(dateFingerprints(print([checked]), first, LATER), first);
});

test("a new price moves that product and the site, nothing else", () => {
  const next = dateFingerprints(print([{ ...deal, currentPrice: 450 }]), first, LATER);
  assert.equal(next.site.date, LATER);
  assert.equal(next.products["macbook-neo"].date, LATER);
  const moved = Object.values(next.products).filter((item) => item.date === LATER);
  assert.equal(moved.length, 1);
});

test("an edited article moves the site date but no product date", () => {
  const edited = structuredClone(content);
  edited.entries.find((entry) => entry.type === "article" && entry.publishedVersion).fields.summary = "Corrected.";
  const next = dateFingerprints(print([deal], edited), first, LATER);
  assert.equal(next.site.date, LATER);
  assert.ok(Object.values(next.products).every((item) => item.date !== LATER));
});

test("a correction typed into a file counts even when its saved time was not touched", () => {
  const edited = structuredClone(content);
  const product = edited.entries.find((entry) => entry.fields.slug === "macbook-neo");
  product.fields.description = "Corrected.";
  const next = dateFingerprints(print([deal], edited), first, LATER);
  assert.equal(next.products["macbook-neo"].date, LATER);
});

test("saved drafts and hidden changes move no date", () => {
  const edited = structuredClone(content);
  const product = edited.entries.find((entry) => entry.fields.slug === "macbook-neo");
  product.pending = { ...product.fields, description: "Not live yet." };
  product.updatedAt = LATER;
  assert.deepEqual(dateFingerprints(print([deal], edited), first, LATER), first);
});

test("changing how fingerprints are made moves no date", () => {
  const old = structuredClone(first);
  old.version = VERSION - 1;
  old.site.hash = "old";
  assert.equal(dateFingerprints(print([deal]), old, LATER).site.date, first.site.date);
});

test("on Netlify the live dates are used, and an unreadable site claims no new date", async () => {
  const live = async () => ({ ok: true, status: 200, json: async () => first });
  assert.deepEqual(await loadPrevious({ fromLive: true, fetchImpl: live }), { previous: first, keepDates: false });
  const down = async () => {
    throw new Error("offline");
  };
  const result = await loadPrevious({ fromLive: true, fetchImpl: down, attempts: 1 });
  assert.equal(result.keepDates, true);
  const kept = dateFingerprints(print([{ ...deal, currentPrice: 1 }]), first, LATER, { keepDates: true });
  assert.equal(kept.site.date, first.site.date);
});
