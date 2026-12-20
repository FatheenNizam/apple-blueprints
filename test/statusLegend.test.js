import assert from "node:assert/strict";
import test from "node:test";
import { TIMELINE_LEGEND_STATUSES, toggleLegendStatus } from "../src/statusLegend.js";
import { statusLabels } from "../src/statusLabels.js";

test("timeline legend lists released, announced, and rumored in that order", () => {
  assert.deepEqual(TIMELINE_LEGEND_STATUSES, ["released", "announced", "rumored"]);
  assert.deepEqual(
    TIMELINE_LEGEND_STATUSES.map((status) => statusLabels[status]),
    ["Released", "Announced", "Rumored"],
  );
});

test("tapping a legend status filters to that status only", () => {
  assert.deepEqual(toggleLegendStatus([], "rumored"), ["rumored"]);
  assert.deepEqual(toggleLegendStatus(["released"], "announced"), ["announced"]);
  assert.deepEqual(toggleLegendStatus(["released", "announced"], "rumored"), ["rumored"]);
});

test("tapping the active legend status clears back to all statuses", () => {
  assert.deepEqual(toggleLegendStatus(["rumored"], "rumored"), []);
  assert.deepEqual(toggleLegendStatus(["released"], "released"), []);
});

test("tapping a legend status while several statuses are selected isolates that status", () => {
  assert.deepEqual(toggleLegendStatus(["rumored", "announced"], "rumored"), ["rumored"]);
});

test("legend taps write the same statuses array the Filters panel reads", () => {
  const afterLegendTap = toggleLegendStatus([], "released");
  assert.deepEqual(afterLegendTap, ["released"]);
  assert.equal(afterLegendTap.includes("released"), true);
  assert.deepEqual(toggleLegendStatus(afterLegendTap, "released"), []);
});
