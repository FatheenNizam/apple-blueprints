import { getCatalogHomePath, normalizePathname } from "./catalogView.js";
import { getProductSlugFromPath } from "./seo.js";

export const SCROLL_RESET = "reset";
export const SCROLL_PRESERVE = "preserve";
export const SCROLL_HASH = "hash";
export const SCROLL_NONE = "none";

const HASH_WAIT_MS = 10000;

export function getBasePageRoute(pathname = "/") {
  const path = normalizePathname(pathname);
  if (getProductSlugFromPath(path)) {
    return getCatalogHomePath(path);
  }
  return path;
}

export function getLocationHash(location) {
  const hash = String(location?.hash ?? "");
  if (!hash || hash === "#") {
    return "";
  }
  return hash.startsWith("#") ? hash : `#${hash}`;
}

export function getScrollRestorationAction(previousLocation, nextLocation) {
  const nextHash = getLocationHash(nextLocation);

  if (!previousLocation) {
    return nextHash ? SCROLL_HASH : SCROLL_NONE;
  }

  const previousBase = getBasePageRoute(previousLocation.pathname);
  const nextBase = getBasePageRoute(nextLocation.pathname);

  if (previousBase !== nextBase) {
    return nextHash ? SCROLL_HASH : SCROLL_RESET;
  }

  if (nextHash && nextHash !== getLocationHash(previousLocation)) {
    return SCROLL_HASH;
  }

  return SCROLL_PRESERVE;
}

export function getHashTargetId(hash = "") {
  const raw = String(hash || "").replace(/^#/, "");
  if (!raw) {
    return "";
  }

  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export function findHashTarget(hash, root = globalThis.document) {
  const id = getHashTargetId(hash);
  if (!id || !root) {
    return null;
  }

  const exact = root.getElementById?.(id);
  if (exact) {
    return exact;
  }

  const buyGuide = root.getElementById?.(`buy-guide-${id}`);
  if (buyGuide) {
    return buyGuide;
  }

  if (typeof root.querySelector === "function") {
    try {
      const named = root.querySelector(`[name="${cssEscape(id)}"]`);
      if (named) {
        return named;
      }
    } catch {
      return null;
    }
  }

  return null;
}

function cssEscape(value) {
  if (typeof CSS !== "undefined" && typeof CSS.escape === "function") {
    return CSS.escape(value);
  }
  return String(value).replace(/["\\]/g, "\\$&");
}

export function readWindowScroll(win = globalThis.window) {
  if (!win) {
    return { x: 0, y: 0 };
  }

  const doc = win.document;
  const y = win.scrollY || doc?.documentElement?.scrollTop || doc?.body?.scrollTop || 0;
  const x = win.scrollX || doc?.documentElement?.scrollLeft || doc?.body?.scrollLeft || 0;
  return { x, y };
}

export function scrollWindowTo(top = 0, left = 0, win = globalThis.window) {
  if (!win) {
    return;
  }

  const doc = win.document;
  const html = doc?.documentElement;
  const body = doc?.body;
  const previousHtmlBehavior = html?.style?.scrollBehavior;
  const previousBodyBehavior = body?.style?.scrollBehavior;

  if (html?.style) {
    html.style.scrollBehavior = "auto";
  }
  if (body?.style) {
    body.style.scrollBehavior = "auto";
  }

  win.scrollTo({ top, left, behavior: "auto" });

  if (html) {
    html.scrollTop = top;
    html.scrollLeft = left;
  }
  if (body) {
    body.scrollTop = top;
    body.scrollLeft = left;
  }

  if (html?.style && previousHtmlBehavior != null) {
    html.style.scrollBehavior = previousHtmlBehavior;
  }
  if (body?.style && previousBodyBehavior != null) {
    body.style.scrollBehavior = previousBodyBehavior;
  }
}

export function resetWindowScroll(win = globalThis.window) {
  scrollWindowTo(0, 0, win);
}

export function scrollHashTargetIntoView(target, win = globalThis.window) {
  if (!target?.getBoundingClientRect) {
    return false;
  }

  const current = readWindowScroll(win);
  const rect = target.getBoundingClientRect();
  scrollWindowTo(Math.max(0, current.y + rect.top), Math.max(0, current.x + rect.left), win);
  return true;
}

export function applyScrollRestoration(action, { hash = "", win = globalThis.window, timeoutMs = HASH_WAIT_MS } = {}) {
  if (action === SCROLL_NONE || action === SCROLL_PRESERVE) {
    return () => {};
  }

  if (action === SCROLL_RESET) {
    resetWindowScroll(win);
    const frame = win.requestAnimationFrame?.(() => resetWindowScroll(win));
    return () => {
      if (frame != null) {
        win.cancelAnimationFrame?.(frame);
      }
    };
  }

  if (action !== SCROLL_HASH) {
    return () => {};
  }

  return waitForHashTarget(hash, { win, timeoutMs });
}

export function waitForHashTarget(hash, { win = globalThis.window, timeoutMs = HASH_WAIT_MS } = {}) {
  const doc = win?.document;
  if (!win || !doc) {
    return () => {};
  }

  let settled = false;
  let timeoutId = 0;
  let observer = null;

  const finish = (found) => {
    if (settled) {
      return;
    }
    settled = true;
    observer?.disconnect();
    if (timeoutId) {
      win.clearTimeout(timeoutId);
    }
    if (found) {
      scrollHashTargetIntoView(found, win);
      win.requestAnimationFrame?.(() => {
        const latest = findHashTarget(hash, doc) || found;
        scrollHashTargetIntoView(latest, win);
      });
      return;
    }
    resetWindowScroll(win);
  };

  const tryFind = () => {
    const target = findHashTarget(hash, doc);
    if (target) {
      finish(target);
      return true;
    }
    return false;
  };

  if (tryFind()) {
    return () => {};
  }

  if (typeof win.MutationObserver === "function") {
    observer = new win.MutationObserver(() => {
      tryFind();
    });
    observer.observe(doc.documentElement, { childList: true, subtree: true });
  }

  timeoutId = win.setTimeout(() => finish(null), timeoutMs);

  return () => {
    settled = true;
    observer?.disconnect();
    if (timeoutId) {
      win.clearTimeout(timeoutId);
    }
  };
}
