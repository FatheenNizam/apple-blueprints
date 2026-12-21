import React from "react";

export function CatalogSkeleton({ view }) {
  const isBuyGuide = view === "buy-guide";
  const isExplore = view === "explore";
  const heading = isExplore ? "Explore" : isBuyGuide ? "Buyer's Guide" : "Timeline";
  const intro = isExplore
    ? "Browse Apple products by category, budget, or what's coming next."
    : isBuyGuide
      ? "See what's good to buy today and what's worth waiting for."
      : "Track rumored, announced, and released Apple products by year.";

  return (
    <div
      className={`section catalog-skeleton${isBuyGuide ? " is-buy-guide" : isExplore ? " is-explore" : " is-timeline"}`}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="buy-guide-header">
        <div className="buy-guide-intro">
          <h2>{heading}</h2>
          <p>{intro}</p>
        </div>
      </div>
      <div className="catalog-skeleton-grid" aria-hidden="true">
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
        <div className="catalog-skeleton-card" />
      </div>
      <span className="visually-hidden">Loading products</span>
    </div>
  );
}
