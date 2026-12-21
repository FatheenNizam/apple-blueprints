import assert from "node:assert/strict";
import test from "node:test";
import { TIMELINE_LEGEND_STATUSES } from "../src/statusLegend.js";
import { statusLabels } from "../src/statusLabels.js";

test("timeline legend lists released, announced, and rumored in that order", () => {
  assert.deepEqual(TIMELINE_LEGEND_STATUSES, ["released", "announced", "rumored"]);
  assert.deepEqual(
    TIMELINE_LEGEND_STATUSES.map((status) => statusLabels[status]),
    ["Released", "Announced", "Rumored"],
  );
});

test("timeline legend is a read-only status key", () => {
  assert.equal(TIMELINE_LEGEND_STATUSES.length, 3);
  assert.equal(new Set(TIMELINE_LEGEND_STATUSES).size, 3);
});
