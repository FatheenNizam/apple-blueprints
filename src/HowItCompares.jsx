import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildBuyerTakeaways } from "./compareDiff";
import {
  canCompareProduct,
  getGenerationChipLabel,
  getInlineCompareSelection,
  getOpenGenerationLabel,
  getProductYear,
  getShortGenerationLabel,
} from "./generationLineage";
import { formatCompareTiming, getNewerCompareSide } from "./compareState";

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
  const timingSentence = formatCompareTiming(product, selected);
  const selectedChip = getGenerationChipLabel(selected.fields.productName);
  const currentIsNewer = getNewerCompareSide(product, selected) === "left";
  const newerProduct = currentIsNewer ? product : selected;
  const newerLabel =
    getGenerationChipLabel(newerProduct.fields.productName) ||
    getShortGenerationLabel(newerProduct.fields.productName);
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

      {timingSentence && <p className="how-it-compares-timing">{timingSentence}</p>}

      {takeaways.length > 0 && (
        <ul className="how-it-compares-takeaways">
          {takeaways.map((row) => (
            <li key={row.id} className="how-it-compares-takeaway">
              <span className="how-it-compares-takeaway-label">{row.label}</span>
              <span className="how-it-compares-takeaway-copy">
                {row.kind === "new" && (
                  <span className="compare-new-badge">{newerLabel ? `New in ${newerLabel}` : "New"}</span>
                )}
                {row.kind === "missing" && (
                  <span className="compare-later-badge">{selectedChip ? `In ${selectedChip}` : "Later"}</span>
                )}
                {row.takeaway}
              </span>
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
