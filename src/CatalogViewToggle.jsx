import React from "react";
import { Link } from "react-router-dom";
import { StatusLegend } from "./StatusLegend";
import { BUYERS_GUIDE_PATH } from "./catalogView";

export function CatalogViewToggle({ view }) {
  return (
    <div className="section catalog-view-toggle-row">
      <div className="catalog-view-toggle" role="tablist" aria-label="Catalog view">
        <Link
          role="tab"
          id="catalog-view-timeline"
          aria-selected={view === "timeline"}
          aria-controls="product-timeline"
          className={`catalog-view-toggle-button ${view === "timeline" ? "is-selected" : ""}`}
          to="/"
        >
          Timeline
        </Link>
        <Link
          role="tab"
          id="catalog-view-buy-guide"
          aria-selected={view === "buy-guide"}
          aria-controls="buy-guide"
          className={`catalog-view-toggle-button ${view === "buy-guide" ? "is-selected" : ""}`}
          to={BUYERS_GUIDE_PATH}
        >
          Buyer's Guide
        </Link>
      </div>
      {view === "timeline" && <StatusLegend />}
    </div>
  );
}
