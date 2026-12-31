import { createElement, lazy, useState } from "react";

// Parts most visits never open are downloaded only when needed, so phones start faster.
const loaders = {
  Compare: () => import("./Compare"),
  News: () => import("./News"),
  ProductPage: () => import("./ProductPage"),
};

const RELOADED_KEY = "reloaded-for-new-version";

const loaded = {};

export function loadPage(name) {
  return loaders[name]().then((module) => {
    loaded[name] = module[name];
    return module;
  });
}

function lazyPage(name) {
  const Lazy = lazy(() =>
    loadPage(name).then(
      (module) => ({ default: module[name] }),
      (error) => {
        // A tab left open across a site update asks for a file that is gone. Reload once to get the new one.
        if (sessionStorage.getItem(RELOADED_KEY)) {
          throw error;
        }
        sessionStorage.setItem(RELOADED_KEY, "1");
        window.location.reload();
        return new Promise(() => {});
      },
    ),
  );
  // Code already here is drawn straight away, with no empty moment over a page written at build time.
  return function Page(props) {
    const [Component] = useState(() => loaded[name] ?? Lazy);
    return createElement(Component, props);
  };
}

export const Compare = lazyPage("Compare");
export const News = lazyPage("News");
export const ProductPage = lazyPage("ProductPage");

// Once the page has settled, fetch them quietly so the first tap still feels instant.
export function preloadLazyPages() {
  // Landing straight on one of these pages: fetch its code right away, not after the app has started.
  const path = window.location.pathname;
  if (path.startsWith("/compare")) {
    loaders.Compare().catch(() => {});
  }
  if (path.startsWith("/news")) {
    loaders.News().catch(() => {});
  }
  if (path.includes("/product/")) {
    loaders.ProductPage().catch(() => {});
  }

  const preload = () => setTimeout(() => Object.values(loaders).forEach((load) => load().catch(() => {})), 3000);
  if (document.readyState === "complete") {
    preload();
  } else {
    window.addEventListener("load", preload, { once: true });
  }
}
