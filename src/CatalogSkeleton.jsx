import React from "react";

export function CatalogSkeleton({ view }) {
  const isBuyGuide = view === "buy-guide";
  const isProduct = view === "product";

  return (
    <div
      className={`section catalog-skeleton${isBuyGuide ? " is-buy-guide" : isProduct ? " is-product" : " is-timeline"}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      {!isProduct && (
        <div className="buy-guide-header">
          <div className="buy-guide-intro">
            <h2>{isBuyGuide ? "Buyer's Guide" : "Timeline"}</h2>
            <p>
              {isBuyGuide
                ? "See what's good to buy today and what's worth waiting for."
                : "Track rumored, announced, and released Apple products by year."}
            </p>
          </div>
        </div>
      )}
      <div className="catalog-skeleton-grid" aria-hidden="true">
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
      </div>
      <span className="visually-hidden">{isProduct ? "Loading product" : "Loading products"}</span>
    </div>
  );
}
