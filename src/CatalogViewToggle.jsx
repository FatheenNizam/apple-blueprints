import React from "react";
import { StatusLegend } from "./StatusLegend";

export function CatalogViewToggle({ view, onChange }) {
  return (
    <div className="section catalog-view-toggle-row">
      <div className="catalog-view-toggle" role="tablist" aria-label="Catalog view">
        <button
          type="button"
          role="tab"
          id="catalog-view-timeline"
          aria-selected={view === "timeline"}
          aria-controls="product-timeline"
          className={`catalog-view-toggle-button ${view === "timeline" ? "is-selected" : ""}`}
          onClick={() => onChange("timeline")}
        >
          Timeline
        </button>
        <button
          type="button"
          role="tab"
          id="catalog-view-buy-guide"
          aria-selected={view === "buy-guide"}
          aria-controls="buy-guide"
          className={`catalog-view-toggle-button ${view === "buy-guide" ? "is-selected" : ""}`}
          onClick={() => onChange("buy-guide")}
        >
          Buy or Wait
        </button>
      </div>
      {view === "timeline" && <StatusLegend />}
    </div>
  );
}
