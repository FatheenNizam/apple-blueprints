import React from "react";

const CHECK = "M3 8.5l3.2 3.2L13 5";
const THUMB =
  "M2.5 7.5h2.3v6H2.5zM4.8 7.8L7.6 2.4c1 0 1.7.8 1.5 1.8l-.4 2.3h3.6c.9 0 1.5.8 1.3 1.6l-1 4.3c-.2.7-.7 1.1-1.4 1.1H4.8";
const CLOCK = "M8 2a6 6 0 100 12A6 6 0 008 2zM8 4.8V8l2.3 1.5";
const HOURGLASS = "M4 2h8M4 14h8M5 2v2.2L8 8l3-3.8V2M5 14v-2.2L8 8l3 3.8V14";
const NEWER = "M8 2a6 6 0 100 12A6 6 0 008 2zM8 11V5.2M5.6 7.6L8 5.2l2.4 2.4";
const CALENDAR = "M3 3.5h10v10H3zM3 6.8h10M5.5 2v3M10.5 2v3";

const PATHS = {
  buy: CHECK,
  "mid-cycle": THUMB,
  caution: CLOCK,
  wait: HOURGLASS,
  superseded: NEWER,
  upcoming: CALENDAR,
  rumored: CALENDAR,
  announced: CALENDAR,
};

// Decorative: the words next to it carry the meaning.
export function VerdictIcon({ verdict }) {
  if (!PATHS[verdict]) {
    return null;
  }

  return (
    <svg
      className="verdict-icon"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={PATHS[verdict]} />
    </svg>
  );
}
