import { useSyncExternalStore } from "react";

export const THEMES = [
  ["light", "Light"],
  ["dark", "Dark"],
  ["auto", "Auto"],
];

const KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";
const listeners = new Set();
let current = null;

function readTheme() {
  const set = typeof document === "undefined" ? null : document.documentElement?.dataset.theme;
  return set === "light" || set === "dark" ? set : "auto";
}

// Browser bar color: index.html has one meta per color, chosen by its media query.
function syncThemeColor(theme) {
  document.querySelectorAll('meta[name="theme-color"]').forEach((meta) => {
    const color = meta.content.toUpperCase() === "#0A0A0A" ? "dark" : "light";
    meta.media = theme === "auto" ? `(prefers-color-scheme: ${color})` : theme === color ? "all" : "not all";
  });
}

export function setTheme(theme) {
  if (theme === "auto") {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Private browsing can block storage; the choice then lasts for this visit.
  }
  current = theme;
  syncThemeColor(theme);
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  if (current === null) {
    current = readTheme();
    syncThemeColor(current);
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useTheme() {
  return useSyncExternalStore(subscribe, readTheme, () => "auto");
}

// The media value for a <source> that holds the dark version of an image.
export function darkSourceMedia(theme) {
  if (theme === "dark") {
    return "all";
  }
  return theme === "light" ? "not all" : DARK_QUERY;
}
