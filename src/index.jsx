import React from "react";
import { RouterProvider } from "react-router-dom";
import { createRoot } from "react-dom/client";
import { router } from "./router";
import { watchImages } from "./eagerImages";
import { loadPage, preloadLazyPages } from "./lazyPages";
import { loadCatalogSnapshot } from "./catalogSnapshot";

const wrapper = document.querySelector("#wrapper");
watchImages(wrapper);
preloadLazyPages();

function start() {
  createRoot(wrapper).render(<RouterProvider router={router} />);
}

// A page written at build time stays on screen until everything needed to draw it again has arrived.
const written = wrapper.hasChildNodes() || document.querySelector("#modal [data-prerendered]");
if (written) {
  const path = window.location.pathname;
  const page = path.startsWith("/news") ? "News" : path.includes("/product/") ? "ProductPage" : null;
  Promise.all([loadCatalogSnapshot(), page && loadPage(page)])
    .then(([snapshot]) => {
      window.__initialSnapshot = snapshot;
    })
    .finally(start);
} else {
  start();
}
