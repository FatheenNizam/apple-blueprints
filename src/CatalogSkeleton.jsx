import React from "react";

export function CatalogSkeleton({ view }) {
  const isBuyGuide = view === "buy-guide";
  const isExplore = view === "explore";
  const isCompare = view === "compare";
  const isDeals = view === "deals";
  const heading = isDeals ? "Deals" : isCompare ? "Compare" : isExplore ? "Explore" : isBuyGuide ? "Buyer's Guide" : "Timeline";
  const intro = isDeals
    ? "See verified Apple deals with the current price, the original price, and whether now is a good time to buy."
    : isCompare
      ? "Compare Apple products side by side across specs, deals, and Buyer's Guide timing."
      : isExplore
        ? "Browse Apple products by category, budget, or what's coming next."
        : isBuyGuide
          ? "See what's good to buy today and what's worth waiting for."
          : "Track rumored, announced, and released Apple products by year.";

  return (
    <div
      className={`section catalog-skeleton${
        isBuyGuide
          ? " is-buy-guide"
          : isExplore
            ? " is-explore"
            : isCompare
              ? " is-compare"
              : isDeals
                ? " is-deals"
                : " is-timeline"
      }`}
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
        {!isCompare && <div className="catalog-skeleton-card" />}
      </div>
      <span className="visually-hidden">Loading products</span>
    </div>
  );
}
