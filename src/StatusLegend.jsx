import React, { useContext } from "react";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { TIMELINE_LEGEND_STATUSES } from "./statusLegend";
import { statusLabels } from "./statusLabels";

export function StatusLegend() {
  const filters = useContext(ProductFiltersContext);

  if (!filters || filters.catalogView === "buy-guide") {
    return null;
  }

  return (
    <div className="section status-legend">
      <ul className="status-legend-pill" aria-label="Product status key">
        {TIMELINE_LEGEND_STATUSES.map((status) => (
          <li key={status} className={`status-legend-item ${status}-product`}>
            <span className="status-legend-dot" aria-hidden="true"></span>
            <span className="status-legend-label">{statusLabels[status]}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
