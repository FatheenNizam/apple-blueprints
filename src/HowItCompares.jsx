import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildBuyerTakeaways } from "./compareDiff";
import { canCompareProduct, getInlineCompareSelection, getProductYear } from "./generationLineage";
import { formatReleaseGap } from "./compareState";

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
  const gapLabel = formatReleaseGap(selected, product);

  return (
    <section className="release-cycle how-it-compares" aria-labelledby="how-it-compares-heading">
      <div className="release-cycle-header">
        <h4 id="how-it-compares-heading">How it compares</h4>
      </div>

      <div className="how-it-compares-pills" role="group" aria-label="Choose a generation to compare">
        {targets.map((target) => {
          const year = getProductYear(target);
          const isSelected = target.fields.slug === selected.fields.slug;
          return (
            <button
              key={target.fields.slug}
              type="button"
              className={`how-it-compares-pill ${isSelected ? "is-selected" : ""}`}
              aria-pressed={isSelected}
              onClick={() => setSelectedSlug(target.fields.slug)}
            >
              {year ? `${year} · ${target.fields.productName}` : target.fields.productName}
            </button>
          );
        })}
      </div>

      <div className="how-it-compares-summary">
        <p className="how-it-compares-summary-copy">
          vs. {selected.fields.productName}
          {gapLabel ? ` · ${gapLabel}` : ""}
        </p>
        <Link className="how-it-compares-view" to={`/product/${selected.fields.slug}`}>
          View {selected.fields.productName} →
        </Link>
      </div>

      {takeaways.length > 0 && (
        <ul className="how-it-compares-takeaways">
          {takeaways.map((row) => (
            <li key={row.id} className="how-it-compares-takeaway">
              <span className="how-it-compares-takeaway-label">{row.label}</span>
              <span className="how-it-compares-takeaway-copy">
                {row.kind === "new" && <span className="compare-new-badge">New</span>}
                {row.takeaway}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
