import assert from "node:assert/strict";
import test from "node:test";
import {
  formatTimelineYearLabel,
  getActiveTimelineYear,
  getTimelineYearHeadingId,
  getVisibleTimelineYears,
  getYearJumpScrollOffset,
  scrollToTimelineYear,
  shouldShowYearJumpBar,
} from "../src/timelineYearJump.js";

const filteredYears = [
  { yearName: 2026, months: [{ name: "September", products: [{ id: "iphone-17" }] }] },
  { yearName: 2025, months: [{ name: "September", products: [{ id: "iphone-16" }] }] },
  { yearName: 2024, months: [{ name: "March", products: [{ id: "macbook-air-m3" }] }] },
];

test("continuous timeline lists every matching year in chronological feed order", () => {
  const years = getVisibleTimelineYears(filteredYears, []);

  assert.deepEqual(years, ["2026", "2025", "2024"]);
  assert.equal(shouldShowYearJumpBar(years), true);
});

test("year-jump bar hides when filters leave fewer than two visible years", () => {
  const years = getVisibleTimelineYears(
    filteredYears.filter((year) => year.yearName === 2025),
    [],
  );

  assert.deepEqual(years, ["2025"]);
  assert.equal(shouldShowYearJumpBar(years), false);
  assert.equal(shouldShowYearJumpBar([]), false);
  assert.equal(shouldShowYearJumpBar(["2026", "2025"], "buy-guide"), false);
});

test("year-jump pills follow the currently visible years after product-line filters", () => {
  const macYears = filteredYears.filter((year) => year.yearName !== 2026);
  const years = getVisibleTimelineYears(macYears, []);

  assert.deepEqual(years, ["2025", "2024"]);
  assert.equal(shouldShowYearJumpBar(years), true);
});

test("unknown products add an undated group only when they remain visible", () => {
  const years = getVisibleTimelineYears(filteredYears, [{ id: "rumored-device" }]);

  assert.deepEqual(years, ["2026", "2025", "2024", "unknown"]);
  assert.equal(formatTimelineYearLabel("unknown"), "No date yet");
  assert.equal(getTimelineYearHeadingId("2025"), "timeline-year-2025");
  assert.deepEqual(getVisibleTimelineYears(filteredYears, []), ["2026", "2025", "2024"]);
});

test("active year pill updates as headings pass the sticky offset", () => {
  assert.equal(
    getActiveTimelineYear(
      [
        { year: "2026", top: -420 },
        { year: "2025", top: 48 },
        { year: "2024", top: 860 },
      ],
      { scrollOffset: 76 },
    ),
    "2025",
  );
  assert.equal(
    getActiveTimelineYear(
      [
        { year: "2026", top: -420 },
        { year: "2025", top: 180 },
        { year: "2024", top: 860 },
      ],
      { scrollOffset: 76 },
    ),
    "2026",
  );
  assert.equal(
    getActiveTimelineYear(
      [
        { year: "2026", top: 120 },
        { year: "2025", top: 640 },
      ],
      { scrollOffset: 76 },
    ),
    "2026",
  );
  assert.equal(
    getActiveTimelineYear(
      [
        { year: "2024", top: -240 },
        { year: "2023", top: 76.4 },
        { year: "2022", top: 780 },
      ],
      { scrollOffset: 76 },
    ),
    "2023",
  );
});

test("clicking a year pill scrolls to that year heading", () => {
  const calls = [];
  const heading = {
    scrollIntoView(options) {
      calls.push(options);
    },
  };
  const fakeDocument = {
    getElementById(id) {
      return id === "timeline-year-2024" ? heading : null;
    },
  };

  assert.equal(scrollToTimelineYear("2024", { document: fakeDocument, reduceMotion: false }), true);
  assert.deepEqual(calls, [{ behavior: "smooth", block: "start" }]);
  assert.equal(scrollToTimelineYear("1999", { document: fakeDocument }), false);
});

test("year headings keep enough scroll margin to clear the sticky jump bar", () => {
  assert.equal(getYearJumpScrollOffset(52), 72);
  assert.equal(getYearJumpScrollOffset(0), 76);
  assert.equal(getYearJumpScrollOffset(52, 20, 76), 148);
  assert.equal(getYearJumpScrollOffset(0, 20, 64), 140);
});
