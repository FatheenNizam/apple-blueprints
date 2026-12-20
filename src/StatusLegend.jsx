import React, { useContext } from "react";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { TIMELINE_LEGEND_STATUSES } from "./statusLegend";
import { statusLabels } from "./statusLabels";

export function StatusLegend() {
  const filters = useContext(ProductFiltersContext);

  if (!filters || filters.catalogView === "buy-guide") {
    return null;
  }

  const { statuses, selectLegendStatus } = filters;
  const hasStatusFilter = statuses.length > 0;

  return (
    <div
      className={`section status-legend ${hasStatusFilter ? "has-status-filter" : ""}`}
      role="group"
      aria-label="Product status"
    >
      {TIMELINE_LEGEND_STATUSES.map((status) => {
        const isPressed = statuses.includes(status);
        const label = statusLabels[status];

        return (
          <button
            key={status}
            type="button"
            className={`status-legend-item ${status}-product ${isPressed ? "is-selected" : ""}`}
            aria-pressed={isPressed}
            aria-label={isPressed ? `Clear ${label} filter` : `Show ${label} products`}
            onClick={() => selectLegendStatus(status)}
          >
            <span className="status-legend-label">{label}</span>
          </button>
        );
      })}
    </div>
  );
}
