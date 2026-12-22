import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  getBuyGuideCardPills,
  getExploreCardPills,
  getBuyerGuideHeading,
  getProductStatusBadge,
  getProductStatusLabel,
} from "../src/productModal.js";
import { getAtAGlanceRows } from "../src/productFacts.js";
import {
  daysBetween,
  findNextReleasedEvent,
  formatProductReleaseAge,
  getCalendarAgeParts,
  getProductDateValue,
  getBuyGuideGroups,
  getProductReleaseCycle,
  parseCatalogDate,
  startOfUtcDay,
} from "../src/releaseCycle.js";
import { getAvailability } from "../src/productPricing.js";
import { getComingSoonExploreProducts, getCurrentExploreProducts } from "../src/exploreCatalog.js";

const NOW = new Date("2026-12-21T12:00:00Z");

function loadCatalogProducts() {
  const snapshotPath = join(dirname(fileURLToPath(import.meta.url)), "../src/generated/catalog-data.json");
  const snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
  const products = snapshot?.products?.items ?? [];
  assert.equal(products.length > 0, true, "Committed catalog snapshot must include products");
  return products;
}

function findProduct(products, slug) {
  return products.find((product) => product.fields?.slug === slug);
}

test("catalog fixtures keep iPhone 16, iPhone 17, AirPods Max 2, and iPhone 18 badges honest", async () => {
  const products = loadCatalogProducts();
  assert.equal(products.length >= 163, true);

  const iphone16 = findProduct(products, "iphone-16");
  const iphone17 = findProduct(products, "iphone-17");
  const airpodsMax2 = findProduct(products, "airpods-max-2");
  const iphone18 = findProduct(products, "iphone-18");
  assert.ok(iphone16 && iphone17 && airpodsMax2 && iphone18);

  const iphone16Cycle = getProductReleaseCycle(iphone16, products, NOW);
  const iphone16Badge = getProductStatusBadge(iphone16, iphone16Cycle);
  assert.equal(iphone16Cycle.verdictLabel, "Newer model out");
  assert.equal(getBuyerGuideHeading(iphone16Cycle, iphone16), "Newer model out");
  assert.notEqual(iphone16Badge.label, "Available · Latest model");
  assert.equal(iphone16Badge.label, "Available · Older gen");
  assert.deepEqual(
    iphone16Badge.pills.map((pill) => pill.label),
    ["Available", "Older gen"],
  );
  assert.equal(iphone16Badge.pills[0].dot, true);
  assert.equal(iphone16Badge.pills[1].dot, false);
  assert.equal(iphone16Badge.tone, "older-gen");
  assert.equal(iphone16Badge.dot, true);
  assert.equal(iphone16Cycle.releaseAgeLabel, "2 years, 3 months");
  assert.equal(
    getAtAGlanceRows(iphone16, products, NOW).find((row) => row.label === "Availability").value,
    "Available · Older gen",
  );

  for (const latest of [iphone17, airpodsMax2]) {
    const cycle = getProductReleaseCycle(latest, products, NOW);
    const badge = getProductStatusBadge(latest, cycle);
    assert.equal(cycle.isLatestGeneration, true);
    assert.equal(badge.label, "Available · Latest model");
    assert.deepEqual(
      badge.pills.map((pill) => pill.label),
      ["Available", "Latest model"],
    );
    assert.notEqual(cycle.verdictLabel, "Newer model out");
  }

  const rumoredCycle = getProductReleaseCycle(iphone18, products, NOW);
  assert.equal(getProductStatusBadge(iphone18, rumoredCycle).label, "Rumored");
  assert.equal(getBuyerGuideHeading(rumoredCycle, iphone18), "Not released yet");
});

test("catalog-wide invariants: own release age and Latest model only for the newest generation", async () => {
  const products = loadCatalogProducts();
  assert.equal(products.length, 163);

  const nowMs = startOfUtcDay(NOW);
  const contradictions = [];
  const ageMismatches = [];
  const timelineIssues = [];
  const verdictIssues = [];
  const stillSoldSuperseded = [];
  let supersededCount = 0;
  let supersededAgeUsesOwnDate = 0;

  for (const product of products) {
    const cycle = getProductReleaseCycle(product, products, NOW);
    const badge = getProductStatusBadge(product, cycle);
    const heading = cycle ? getBuyerGuideHeading(cycle, product) : "";
    const glance = getAtAGlanceRows(product, products, NOW).find((row) => row.label === "Availability")?.value ?? "";
    const status = product.fields.status;
    const availability = getAvailability(product);

    if (badge?.label === "Available · Latest model" && (heading === "Newer model out" || cycle?.isSuperseded)) {
      contradictions.push(`${product.fields.slug}: ${badge.label} + ${heading}`);
    }
    if (glance === "Available · Latest model" && heading === "Newer model out") {
      contradictions.push(`${product.fields.slug}: glance Available · Latest model + ${heading}`);
    }
    if (status === "released" && cycle?.isSuperseded && badge?.label === "Available · Latest model") {
      contradictions.push(`${product.fields.slug}: superseded product still labeled Available · Latest model`);
    }
    if (status === "released" && availability === "current" && cycle?.isSuperseded) {
      stillSoldSuperseded.push(product.fields.slug);
      if (badge?.label !== "Available · Older gen" || glance !== "Available · Older gen") {
        contradictions.push(`${product.fields.slug}: still-sold superseded product labeled ${badge?.label}/${glance}`);
      }
    }
    if (
      badge?.label === "Available · Latest model" &&
      !(status === "released" && availability === "current" && cycle?.isLatestGeneration)
    ) {
      contradictions.push(
        `${product.fields.slug}: Available · Latest model shown without being the newest current generation`,
      );
    }
    if (badge?.label === "Previous model" || glance === "Previous model") {
      contradictions.push(`${product.fields.slug}: badge still uses Previous model`);
    }
    if (status === "released" && ["Rumored", "Announced", "Coming soon", "Not released yet"].includes(heading)) {
      verdictIssues.push(`${product.fields.slug}: released product has verdict ${heading}`);
    }
    if ((status === "rumored" || status === "announced") && heading === "Newer model out") {
      verdictIssues.push(`${product.fields.slug}: upcoming product has verdict ${heading}`);
    }
    if (status === "released" && cycle?.isLatestGeneration && getAvailability(product) === "current") {
      assert.equal(
        badge.label,
        "Available · Latest model",
        `${product.fields.slug} should be Available · Latest model`,
      );
    }

    if (status === "released") {
      const releasedMs = parseCatalogDate(getProductDateValue(product));
      const expectedDays = releasedMs == null ? null : daysBetween(releasedMs, nowMs);
      const expectedAge = formatProductReleaseAge(product, NOW);
      if (cycle?.daysSinceRelease !== expectedDays || cycle?.releaseAgeLabel !== expectedAge) {
        ageMismatches.push(
          `${product.fields.slug}: days ${cycle?.daysSinceRelease} vs ${expectedDays}, age ${cycle?.releaseAgeLabel} vs ${expectedAge}`,
        );
      }
      if (cycle?.isSuperseded) {
        supersededCount += 1;
        const latestMs = parseCatalogDate(cycle.latestReleaseDate);
        const latestDays = latestMs == null ? null : daysBetween(latestMs, nowMs);
        if (cycle.daysSinceRelease === expectedDays && cycle.releaseAgeLabel === expectedAge) {
          supersededAgeUsesOwnDate += 1;
        }
        if (
          latestDays != null &&
          expectedDays != null &&
          latestDays !== expectedDays &&
          cycle.daysSinceRelease === latestDays
        ) {
          ageMismatches.push(
            `${product.fields.slug}: Time since release used the newest model's age (${latestDays} days) instead of ${expectedDays}`,
          );
        }
      }
      if (releasedMs != null) {
        const parts = getCalendarAgeParts(releasedMs, nowMs);
        assert.equal(parts.future, false, `${product.fields.slug} release date is in the future`);
      }
    }

    const nodes = cycle?.timeline?.nodes ?? [];
    if (nodes.length) {
      const percents = nodes.map((node) => node.percent);
      const ordered = percents.every((percent, index) => index === 0 || percent + 1e-9 >= percents[index - 1]);
      const inBounds = percents.every((percent) => percent >= 0 && percent <= 100);
      if (!ordered || !inBounds) {
        timelineIssues.push(
          `${product.fields.slug}: ${JSON.stringify(nodes.map((node) => [node.caption, node.percent]))}`,
        );
      }
    }

    if (cycle?.kind === "superseded") {
      const successor = findNextReleasedEvent(cycle, product);
      const newer = nodes.find((node) => node.id === "newer-model");
      if (successor && newer) {
        assert.equal(newer.detail, successor.primaryProduct.fields.productName);
        assert.equal(newer.ms, successor.dateMs);
      }
    }
  }

  assert.deepEqual(contradictions, []);
  assert.deepEqual(ageMismatches, []);
  assert.deepEqual(timelineIssues, []);
  assert.deepEqual(verdictIssues, []);
  assert.equal(supersededCount, 104);
  assert.equal(supersededAgeUsesOwnDate, 104);
  assert.deepEqual(stillSoldSuperseded.sort(), [
    "iphone-16",
    "macbook-pro-14-inch-m5-pro-m5-max",
    "macbook-pro-16-inch-m5-pro-m5-max",
  ]);
});

test("Explore cards hide Available, Latest model, and Older gen while keeping Discontinued and Rumored", () => {
  const products = loadCatalogProducts();
  const currentProducts = getCurrentExploreProducts(products);
  const comingSoonProducts = getComingSoonExploreProducts(products);
  assert.equal(currentProducts.length > 0, true);
  assert.equal(comingSoonProducts.length > 0, true);

  const leftover = [];
  for (const product of currentProducts) {
    const cycle = getProductReleaseCycle(product, products, NOW);
    const pills = getExploreCardPills(getProductStatusBadge(product, cycle)).map((pill) => pill.label);
    if (pills.includes("Available") || pills.includes("Latest model") || pills.includes("Older gen")) {
      leftover.push(`${product.fields.slug}: ${pills.join(", ")}`);
    }
    if (getAvailability(product) === "current") {
      assert.deepEqual(pills, [], `${product.fields.slug} should not show Explore status pills`);
    }
    if (getAvailability(product) === "discontinued") {
      assert.deepEqual(pills, ["Discontinued"], `${product.fields.slug} should keep the Discontinued pill`);
    }
  }

  for (const slug of ["iphone-16", "macbook-pro-14-inch-m5-pro-m5-max", "macbook-pro-16-inch-m5-pro-m5-max"]) {
    const product = findProduct(products, slug);
    const cycle = getProductReleaseCycle(product, products, NOW);
    assert.deepEqual(getExploreCardPills(getProductStatusBadge(product, cycle)), [], slug);
    assert.equal(cycle.verdictLabel, "Newer model out", slug);
  }

  for (const slug of ["iphone-17", "iphone-18-pro"]) {
    const product = findProduct(products, slug);
    const cycle = getProductReleaseCycle(product, products, NOW);
    assert.deepEqual(getExploreCardPills(getProductStatusBadge(product, cycle)), [], slug);
    assert.ok(cycle?.verdictLabel, `${slug} should keep a Buyer's Guide verdict`);
  }

  const rumored = comingSoonProducts.filter((product) => product.fields.status === "rumored");
  assert.equal(rumored.length > 0, true);
  for (const product of rumored) {
    assert.equal(getProductStatusLabel(product.fields.status), "Rumored", product.fields.slug);
    assert.deepEqual(
      getExploreCardPills(getProductStatusBadge(product, getProductReleaseCycle(product, products, NOW))),
      [],
    );
  }

  assert.deepEqual(leftover, []);
});

test("Buyer's Guide featured products omit Available and Latest model card pills", () => {
  const products = loadCatalogProducts();
  const groups = getBuyGuideGroups(products, NOW);
  const featured = groups.flatMap((group) =>
    group.subLines.map((cycle) => cycle.latestProduct ?? cycle.upcomingSuccessor),
  );
  assert.equal(featured.length > 0, true);

  const leftover = [];
  for (const summary of featured) {
    const product = findProduct(products, summary.slug);
    assert.ok(product, summary.slug);
    const cycle = getProductReleaseCycle(product, products, NOW);
    const pills = getBuyGuideCardPills(getProductStatusBadge(product, cycle)).map((pill) => pill.label);
    if (pills.includes("Available") || pills.includes("Latest model")) {
      leftover.push(`${summary.slug}: ${pills.join(", ")}`);
    }
    if (product.fields.status === "released" && getAvailability(product) === "current") {
      assert.equal(cycle?.isLatestGeneration, true, `${summary.slug} should be the current generation`);
      assert.deepEqual(pills, [], `${summary.slug} should not show Buyer's Guide status pills`);
    }
    if (getAvailability(product) === "discontinued") {
      assert.deepEqual(pills, ["Discontinued"], `${summary.slug} should keep the Discontinued pill`);
    }
  }

  assert.deepEqual(leftover, []);
});
