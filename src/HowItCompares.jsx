import React, { useContext, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildBuyerTakeaways } from "./compareDiff";
import {
  canCompareProduct,
  getComparePillLabel,
  getGenerationChipLabel,
  getInlineCompareSelection,
  getProductYear,
  getSameLineProducts,
  getShortGenerationLabel,
} from "./generationLineage";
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
  const siblingNames = useMemo(
    () => getSameLineProducts(product, catalogProducts).map((item) => item.fields?.productName).filter(Boolean),
    [product, catalogProducts],
  );
  const pillsRef = useRef(null);
  const [pillFade, setPillFade] = useState({ left: false, right: false });

  useEffect(() => {
    setSelectedSlug(defaultSelection.selected?.fields?.slug ?? null);
  }, [product?.fields?.slug, defaultSelection.selected?.fields?.slug]);

  useEffect(() => {
    const node = pillsRef.current;
    if (!node) {
      return undefined;
    }

    const updateFade = () => {
      const maxScroll = node.scrollWidth - node.clientWidth;
      setPillFade({
        left: node.scrollLeft > 2,
        right: maxScroll - node.scrollLeft > 2,
      });
    };

    updateFade();
    node.addEventListener("scroll", updateFade, { passive: true });
    window.addEventListener("resize", updateFade);
    return () => {
      node.removeEventListener("scroll", updateFade);
      window.removeEventListener("resize", updateFade);
    };
  }, [targets]);

  if (!canCompare || !selected) {
    return null;
  }

  const takeaways = buildBuyerTakeaways(product, selected);
  const gapLabel = formatReleaseGap(selected, product);
  const selectedShortName = getShortGenerationLabel(selected.fields.productName, siblingNames);
  const laterBadge = getGenerationChipLabel(selected.fields.productName)
    ? `In ${getGenerationChipLabel(selected.fields.productName)}`
    : "Later";

  return (
    <section className="release-cycle how-it-compares" aria-labelledby="how-it-compares-heading">
      <div className="release-cycle-header">
        <h4 id="how-it-compares-heading">How it compares</h4>
      </div>

      <div
        ref={pillsRef}
        className={`how-it-compares-pills ${pillFade.left ? "has-fade-left" : ""} ${pillFade.right ? "has-fade-right" : ""}`}
        role="group"
        aria-label="Choose a generation to compare"
      >
        {targets.map((target) => {
          const year = getProductYear(target);
          const fullName = target.fields.productName;
          const isSelected = target.fields.slug === selected.fields.slug;
          const accessibleName = year ? `${fullName}, ${year}` : fullName;
          return (
            <button
              key={target.fields.slug}
              type="button"
              className={`how-it-compares-pill ${isSelected ? "is-selected" : ""}`}
              aria-pressed={isSelected}
              aria-label={accessibleName}
              title={accessibleName}
              onClick={() => setSelectedSlug(target.fields.slug)}
            >
              {getComparePillLabel(target, siblingNames)}
            </button>
          );
        })}
      </div>

      <div className="how-it-compares-summary">
        <div className="how-it-compares-summary-main">
          <p className="how-it-compares-summary-copy">vs. {selected.fields.productName}</p>
          {gapLabel && <span className="how-it-compares-gap">{gapLabel}</span>}
        </div>
        <Link
          className="how-it-compares-view"
          to={`/product/${selected.fields.slug}`}
          aria-label={`View ${selected.fields.productName}`}
        >
          <span className="how-it-compares-view-full">View {selected.fields.productName} →</span>
          <span className="how-it-compares-view-short">View {selectedShortName} →</span>
        </Link>
      </div>

      {takeaways.length > 0 && (
        <ul className="how-it-compares-takeaways">
          {takeaways.map((row) => (
            <li key={row.id} className="how-it-compares-takeaway">
              <span className="how-it-compares-takeaway-label">{row.label}</span>
              <span className="how-it-compares-takeaway-copy">
                {row.kind === "new" && <span className="compare-new-badge">New</span>}
                {row.kind === "missing" && <span className="compare-later-badge">{laterBadge}</span>}
                {row.takeaway}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
