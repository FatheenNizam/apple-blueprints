import { createLucideIcon } from "lucide-react";

// Device pictures drawn for this site, on Lucide's 24px grid so they size and colour like every other icon.
const dot = { fill: "currentColor", stroke: "none" };
const path = (d, extra) => ["path", { d, key: d, ...extra }];
const rect = (x, y, width, height, rx, extra) => ["rect", { x, y, width, height, rx, key: `${x}-${y}-${width}`, ...extra }];
const circle = (cx, cy, r, extra) => ["circle", { cx, cy, r, key: `${cx}-${cy}-${r}`, ...extra }];

export const PhoneIcon = createLucideIcon("device-phone", [rect("6.5", "2", "11", "20", "3"), rect("10", "4.3", "4", "1.6", "0.8", dot)]);

export const MacBookIcon = createLucideIcon("device-macbook", [
  rect("4", "4.5", "16", "11.5", "1.8"),
  path("M10 4.8h4v.7a.8.8 0 0 1-.8.8h-2.4a.8.8 0 0 1-.8-.8z", dot),
  path("M2 18.5h20v.2a1.3 1.3 0 0 1-1.3 1.3H3.3A1.3 1.3 0 0 1 2 18.7z"),
]);

export const PadIcon = createLucideIcon("device-pad", [rect("4", "2.5", "16", "19", "2.4"), circle("12", "5.2", "0.9", dot)]);

export const WatchIcon = createLucideIcon("device-watch", [
  rect("5.5", "6", "11.5", "12", "3.5"),
  path("M8 6l.6-3.5h5.3L14.5 6M8 18l.6 3.5h5.3l.6-3.5"),
  rect("17", "8.3", "2.2", "3.4", "1"),
  path("M18.2 13.8v2"),
]);

export const EarbudsIcon = createLucideIcon("device-earbuds", [
  path("M10.5 7a3.75 3.75 0 1 0-3.75 3.75H8v8.75a1.25 1.25 0 0 0 2.5 0z"),
  path("M13.5 7a3.75 3.75 0 1 1 3.75 3.75H16v8.75a1.25 1.25 0 0 1-2.5 0z"),
]);

export const VisorIcon = createLucideIcon("device-visor", [
  path("M3 11.5C3 8.3 5.5 7 12 7s9 1.3 9 4.5-1.6 5.5-4.5 5.5c-2.2 0-2.7-2-4.5-2s-2.3 2-4.5 2C4.6 17 3 14.7 3 11.5z"),
  path("M3 11.5H1.5M21 11.5h1.5"),
]);

export const HomePodIcon = createLucideIcon("device-homepod", [
  path("M5.5 8c0-2.8 2.4-4.5 6.5-4.5S18.5 5.2 18.5 8v8.5c0 2.5-2.4 4-6.5 4s-6.5-1.5-6.5-4z"),
  ["ellipse", { cx: "12", cy: "7", rx: "3.5", ry: "1.2", key: "top" }],
]);

export const DisplayIcon = createLucideIcon("device-display", [
  rect("2", "3.5", "20", "13", "1.6"),
  path("M10.2 16.5l-.6 4M13.8 16.5l.6 4M7.5 20.5h9"),
]);

export const MagicMouseIcon = createLucideIcon("device-mouse", [rect("6.5", "2.5", "11", "19", "5.5"), path("M7 14.5c3 1 7 1 10 0")]);

export const IMacIcon = createLucideIcon("device-imac", [
  rect("2.5", "3", "19", "14", "1.8"),
  path("M2.5 13.5h19M10 17l-.6 3.5M14 17l.6 3.5M8 20.5h8"),
]);

export const MacBoxIcon = createLucideIcon("device-mac-box", [rect("3", "8.5", "18", "8", "2.4"), path("M6.5 13.5h.01M9.5 13.5h.01")]);

export const MacTowerIcon = createLucideIcon("device-mac-tower", [
  rect("6.5", "4.5", "11", "14.5", "1.6"),
  path("M9 4.5v-2h6v2M9 19v2.5M15 19v2.5M9.5 8h.01M12 8h.01M14.5 8h.01M9.5 11h.01M12 11h.01M14.5 11h.01"),
]);

export const TvBoxIcon = createLucideIcon("device-tv-box", [rect("3.5", "7", "17", "10", "3"), path("M9 14h6")]);

export const RemoteIcon = createLucideIcon("device-remote", [rect("8", "2", "8", "20", "3"), circle("12", "7", "2.3"), path("M10.5 12.5h.01M13.5 12.5h.01")]);
