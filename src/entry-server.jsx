// Draws news, guide and product pages to HTML at build time, so their text is in the served page.
// The browser then draws the same thing again with today's data (see index.jsx).
import React from "react";
import { renderToPipeableStream } from "react-dom/server";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { Writable } from "node:stream";
import { App } from "./App";
import { ProductPage } from "./ProductPage";
import { CatalogContext } from "./CatalogContext";
import { ProductsDataContext } from "./ProductsDataContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { createDefaultFilters } from "./filterProducts";
import { transformProductsData } from "./transformProductsData";

function toHtml(element) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let failure;
    const sink = new Writable({
      write(chunk, encoding, done) {
        chunks.push(Buffer.from(chunk));
        done();
      },
      final(done) {
        done();
        resolve(Buffer.concat(chunks).toString("utf8"));
      },
    });
    const stream = renderToPipeableStream(element, {
      progressiveChunkSize: Number.MAX_SAFE_INTEGER,
      onError(error) {
        failure = error;
      },
      onShellError: reject,
      onAllReady() {
        if (failure) reject(failure);
        else stream.pipe(sink);
      },
    });
  });
}

export function renderPage(pathname, snapshot) {
  globalThis.__initialSnapshot = snapshot;
  return toHtml(
    <MemoryRouter initialEntries={[pathname]}>
      <App />
    </MemoryRouter>,
  );
}

// Only the product card: the page behind it is drawn by the browser.
export function renderProduct(slug, snapshot) {
  const catalog = snapshot.products.items;
  const { productsByYear } = transformProductsData(snapshot.products);
  return toHtml(
    <MemoryRouter initialEntries={[`/product/${slug}`]}>
      <ProductsDataContext.Provider value={productsByYear}>
        <CatalogContext.Provider value={catalog}>
          <ProductFiltersContext.Provider value={{ ...createDefaultFilters(), visibleProducts: catalog }}>
            <Routes>
              <Route path="/product/:product" element={<ProductPage />} />
            </Routes>
          </ProductFiltersContext.Provider>
        </CatalogContext.Provider>
      </ProductsDataContext.Provider>
    </MemoryRouter>,
  );
}
