import React, { useContext, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { buildCompareDiff, normalizeFeatureText } from "./compareDiff";
import {
  canCompareProduct,
  getInlineCompareSelection,
  getProductYear,
} from "./generationLineage";
import {
  formatReleaseGap,
  getNewerCompareSide,
  getProductImageUrl,
} from "./compareState";

const SHORT_CATEGORY_LABELS = {
  chip: "Chip",
  camera: "Camera",
  display: "Display",
  design: "Design",
  battery: "Battery",
  connectivity: "Connectivity",
  other: "Other",
};

export function HowItCompares({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const canCompare = canCompareProduct(product, catalogProducts);
  const defaultSelection = useMemo(
    () => getInlineCompareSelection(product, catalogProducts),
    [product, catalogProducts],
  );
  const [selectedSlug, setSelectedSlug] = useState(defaultSelection.selected?.fields?.slug ?? null);
  const { targets, selected } = getInlineCompareSelection(product, catalogProducts, selectedSlug);

  if (!canCompare || !selected) {
    return null;
  }

  const newerSide = getNewerCompareSide(product, selected);
  const diff = buildCompareDiff(product, selected, { newerSide });
  const changedCategories = diff.categories.filter(
    (category) => category.leftOnly.length > 0 || category.rightOnly.length > 0,
  );
  const gapLabel = formatReleaseGap(selected, product) || formatReleaseGap(product, selected);

  return (
    <section className="release-cycle how-it-compares" aria-labelledby="how-it-compares-heading">
      <div className="release-cycle-header">
        <h4 id="how-it-compares-heading">How it compares</h4>
        <span className="how-it-compares-vs">vs. {selected.fields.productName}</span>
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

      <div className="how-it-compares-strip">
        <CompareThumb product={product} />
        {gapLabel && <span className="how-it-compares-gap">{gapLabel}</span>}
        <CompareThumb product={selected} linked />
      </div>

      {changedCategories.length > 0 && (
        <div className="how-it-compares-diff">
          <h5>What's different</h5>
          {changedCategories.map((category) => (
            <article key={category.id} className="how-it-compares-row">
              <h6>
                <span className="material-symbols-outlined how-it-compares-icon" aria-hidden="true">
                  {category.icon}
                </span>
                {SHORT_CATEGORY_LABELS[category.id] ?? category.label}
              </h6>
              <div className="how-it-compares-columns">
                <DiffList
                  items={category.leftOnly}
                  newerOnly={newerSide === "left" ? category.newerOnly : []}
                  label={product.fields.productName}
                />
                <DiffList
                  items={category.rightOnly}
                  newerOnly={newerSide === "right" ? category.newerOnly : []}
                  label={selected.fields.productName}
                />
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

function CompareThumb({ product, linked = false }) {
  const imageUrl = getProductImageUrl(product);
  const year = getProductYear(product);
  const content = (
    <>
      <span className="how-it-compares-thumb-surface">
        {imageUrl ? (
          <img
            className="how-it-compares-thumb"
            src={`${imageUrl}?fm=webp&h=120`}
            alt=""
            width={56}
            height={56}
          />
        ) : (
          <span className="how-it-compares-thumb-placeholder" aria-hidden="true" />
        )}
      </span>
      <span className="how-it-compares-thumb-copy">
        <span className="how-it-compares-thumb-name">{product.fields.productName}</span>
        {year && <span className="how-it-compares-thumb-year">{year}</span>}
        {linked && <span className="how-it-compares-open">Open {product.fields.productName} →</span>}
      </span>
    </>
  );

  if (!linked) {
    return <div className="how-it-compares-thumb-card">{content}</div>;
  }

  return (
    <Link className="how-it-compares-thumb-card is-linked" to={`/product/${product.fields.slug}`}>
      {content}
    </Link>
  );
}

function DiffList({ items, newerOnly, label }) {
  const newerKeys = new Set((newerOnly ?? []).map(normalizeFeatureText));

  return (
    <div className="how-it-compares-list">
      <p className="how-it-compares-list-label">{label}</p>
      {items.length === 0 ? (
        <p className="how-it-compares-empty">—</p>
      ) : (
        <ul>
          {items.map((item) => {
            const isNew = newerKeys.has(normalizeFeatureText(item));
            return (
              <li key={item} className={isNew ? "is-new" : ""}>
                <span>{item}</span>
                {isNew && <span className="compare-new-badge">New</span>}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
