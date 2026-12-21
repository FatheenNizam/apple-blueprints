import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildBuyerTakeaways } from "./compareDiff";
import {
  canCompareProduct,
  getInlineCompareSelection,
  getOpenGenerationLabel,
  getProductYear,
} from "./generationLineage";
import { formatCompareLead } from "./compareState";

export function HowItCompares({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const canCompare = canCompareProduct(product, catalogProducts);
  const defaultSelection = useMemo(
    () => getInlineCompareSelection(product, catalogProducts),
    [product, catalogProducts],
  );
  const [selectedSlug, setSelectedSlug] = useState(defaultSelection.selected?.fields?.slug ?? null);
  const { targets, selected } = getInlineCompareSelection(product, catalogProducts, selectedSlug);

  useEffect(() => {
    setSelectedSlug(defaultSelection.selected?.fields?.slug ?? null);
  }, [product?.fields?.slug, defaultSelection.selected?.fields?.slug]);

  if (!canCompare || !selected) {
    return null;
  }

  const takeaways = buildBuyerTakeaways(product, selected);
  const leadLine = formatCompareLead(product, selected);
  const openName = getOpenGenerationLabel(selected.fields.productName);

  return (
    <section className="release-cycle how-it-compares" aria-labelledby="how-it-compares-heading">
      <div className="release-cycle-header how-it-compares-header">
        <h4 id="how-it-compares-heading">Compare with</h4>
        <div className="how-it-compares-select-wrap">
          <select
            className="how-it-compares-select"
            aria-label="Compare with another generation"
            value={selected.fields.slug}
            onChange={(event) => setSelectedSlug(event.target.value)}
          >
            {targets.map((target) => {
              const year = getProductYear(target);
              const label = year ? `${target.fields.productName} · ${year}` : target.fields.productName;
              return (
                <option key={target.fields.slug} value={target.fields.slug}>
                  {label}
                </option>
              );
            })}
          </select>
        </div>
      </div>

      {leadLine && <p className="how-it-compares-timing">{leadLine}</p>}

      {takeaways.length > 0 && (
        <ul className="how-it-compares-takeaways">
          {takeaways.map((row) => (
            <li key={row.id} className="how-it-compares-takeaway">
              <span className="how-it-compares-takeaway-label">{row.label}</span>
              <span className="how-it-compares-takeaway-copy">{row.takeaway}</span>
            </li>
          ))}
        </ul>
      )}

      <Link
        className="how-it-compares-open"
        to={`/product/${selected.fields.slug}`}
        aria-label={`Open ${selected.fields.productName}`}
      >
        Open {openName} →
      </Link>
    </section>
  );
}
