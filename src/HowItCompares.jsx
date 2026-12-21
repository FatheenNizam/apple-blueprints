import React, { useContext, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildCompareTable, getVisibleCompareRows } from "./compareTable";
import { canCompareProduct, getInlineCompareSelection, getProductYear } from "./generationLineage";
import { formatCompareApart } from "./compareState";

function getCurrentStatusLabel(product) {
  const year = getProductYear(product);
  const status = product?.fields?.status;
  if (status === "rumored") {
    return year ? `${year} · Rumored` : "Rumored";
  }
  if (status === "announced") {
    return year ? `${year} · Announced` : "Announced";
  }
  return year ? `${year} · Current model` : "Current model";
}

function getSelectedStatusLabel(product) {
  const year = getProductYear(product);
  const status = product?.fields?.status;
  if (status === "rumored") {
    return year ? `${year} · Rumored` : "Rumored";
  }
  return year || "";
}

export function HowItCompares({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const canCompare = canCompareProduct(product, catalogProducts);
  const defaultSelection = useMemo(
    () => getInlineCompareSelection(product, catalogProducts),
    [product, catalogProducts],
  );
  const [selectedSlug, setSelectedSlug] = useState(defaultSelection.selected?.fields?.slug ?? null);
  const [differencesOnly, setDifferencesOnly] = useState(true);
  const { targets, selected } = getInlineCompareSelection(product, catalogProducts, selectedSlug);

  useEffect(() => {
    setSelectedSlug(defaultSelection.selected?.fields?.slug ?? null);
  }, [product?.fields?.slug, defaultSelection.selected?.fields?.slug]);

  if (!canCompare || !selected) {
    return null;
  }

  const rows = buildCompareTable(product, selected);
  const visibleRows = getVisibleCompareRows(rows, differencesOnly);
  const apartLabel = formatCompareApart(product, selected);
  const showingFallback = differencesOnly && visibleRows.length === rows.length && rows.every((row) => !row.differs);

  return (
    <section className="release-cycle how-it-compares" aria-labelledby="how-it-compares-heading">
      <div className="how-it-compares-header">
        <div className="how-it-compares-heading-block">
          <h4 id="how-it-compares-heading">Compare models</h4>
          {apartLabel && <p className="how-it-compares-timing">{apartLabel}</p>}
        </div>
        <div className="how-it-compares-picker">
          <label className="how-it-compares-picker-label" htmlFor="compare-with-select">
            Compare with
          </label>
          <div className="how-it-compares-select-wrap">
            <select
              id="compare-with-select"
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
      </div>

      <div className="how-it-compares-table-wrap">
        <table className="how-it-compares-table">
          <caption className="visually-hidden">
            Comparison of {product.fields.productName} and {selected.fields.productName}
          </caption>
          <thead>
            <tr>
              <th scope="col">Feature</th>
              <th scope="col" className="is-current">
                <span className="how-it-compares-model">{product.fields.productName}</span>
                <span className="how-it-compares-model-meta">{getCurrentStatusLabel(product)}</span>
              </th>
              <th scope="col">
                <span className="how-it-compares-model">{selected.fields.productName}</span>
                {getSelectedStatusLabel(selected) && (
                  <span className="how-it-compares-model-meta">{getSelectedStatusLabel(selected)}</span>
                )}
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.map((row) => (
              <tr key={row.id}>
                <th scope="row">{row.label}</th>
                <td className="is-current">
                  <span className="how-it-compares-value">{row.currentValue}</span>
                  {row.delta && (
                    <span className={`how-it-compares-delta is-${row.delta.tone}`}>{row.delta.text}</span>
                  )}
                </td>
                <td>
                  <span className="how-it-compares-value">{row.selectedValue}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {showingFallback && (
        <p className="how-it-compares-timing">These models list the same catalog specs.</p>
      )}

      <div className="how-it-compares-footer">
        <label className="how-it-compares-toggle">
          <input
            type="checkbox"
            checked={differencesOnly}
            onChange={(event) => setDifferencesOnly(event.target.checked)}
          />
          Show differences only
        </label>
        <Link
          className="how-it-compares-open"
          to={`/product/${selected.fields.slug}`}
          aria-label={`View compared model, ${selected.fields.productName}`}
        >
          View compared model ↗
        </Link>
      </div>
    </section>
  );
}
