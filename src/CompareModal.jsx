import React, { useContext, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import FocusTrap from "focus-trap-react";
import { CatalogContext } from "./CatalogContext";
import { CompareContext } from "./CompareContext";
import { ProductPicker } from "./ProductPicker";
import { statusLabels } from "./statusLabels";
import { buildCompareDiff, normalizeFeatureText } from "./compareDiff";
import { getGenerationLineKey, getGenerationStep } from "./generationLineage";
import {
  formatGenerationGap,
  getNewerCompareSide,
  getOfficialSource,
  getProductImageUrl,
  getProductReleaseDateLabel,
  resolveCompareProducts,
} from "./compareState";

export function CompareModal() {
  const catalogProducts = useContext(CatalogContext);
  const compare = useContext(CompareContext);
  const dialogRef = useRef(null);
  const previouslyFocused = useRef(null);

  const { left, right } = useMemo(
    () => resolveCompareProducts(catalogProducts, { leftSlug: compare.leftSlug, rightSlug: compare.rightSlug }),
    [catalogProducts, compare.leftSlug, compare.rightSlug],
  );
  const lineKey = getGenerationLineKey(left || right);
  const newerSide = getNewerCompareSide(left, right);
  const diff = useMemo(
    () => (left && right ? buildCompareDiff(left, right, { newerSide }) : null),
    [left, right, newerSide],
  );
  const gapLabel = left && right ? formatGenerationGap(left, right, catalogProducts) : "";

  useEffect(() => {
    previouslyFocused.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.body.style.overflow = previousOverflow;
      const trigger = previouslyFocused.current;
      if (trigger && typeof trigger.focus === "function") {
        trigger.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        compare.closeCompare();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);
    return () => document.removeEventListener("keydown", handleKeyDown, true);
  }, [compare]);

  const stepSide = (side, direction) => {
    const current = side === "left" ? left : right;
    const other = side === "left" ? right : left;
    const nextProduct = getGenerationStep(current, catalogProducts, direction, {
      excludeSlug: other?.fields?.slug,
    });
    if (nextProduct?.fields?.slug) {
      compare.setCompareProduct(side, nextProduct.fields.slug);
    }
  };

  if (!compare.isOpen) {
    return null;
  }

  return createPortal(
    <div className="compare-layer">
      <div className="compare-overlay" onClick={compare.closeCompare} />
      <FocusTrap
        focusTrapOptions={{
          allowOutsideClick: true,
          escapeDeactivates: false,
          fallbackFocus: () => dialogRef.current,
          returnFocusOnDeactivate: true,
        }}
      >
        <div
          ref={dialogRef}
          className="compare-modal"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-modal-title"
          tabIndex={-1}
        >
          <div className="compare-modal-header">
            <h2 id="compare-modal-title">{lineKey ? `Compare ${lineKey} generations` : "Compare generations"}</h2>
            <button type="button" className="compare-close-button" onClick={compare.closeCompare} aria-label="Close">
              <span aria-hidden="true">×</span>
            </button>
            <div className="compare-modal-controls">
              <ProductPicker
                id="compare-product-a"
                label="Product A"
                products={catalogProducts}
                selectedProduct={left}
                excludeSlug={right?.fields?.slug}
                lineKey={lineKey}
                onSelect={(slug) => compare.setCompareProduct("left", slug)}
              />
              <button
                type="button"
                className="compare-swap-button"
                onClick={compare.swapCompareProducts}
                aria-label="Swap products"
              >
                ⇄
              </button>
              <ProductPicker
                id="compare-product-b"
                label="Product B"
                products={catalogProducts}
                selectedProduct={right}
                excludeSlug={left?.fields?.slug}
                lineKey={lineKey}
                onSelect={(slug) => compare.setCompareProduct("right", slug)}
              />
            </div>
          </div>
          <div className="compare-modal-body">
            <div className="compare-hero">
              <CompareHeroCard
                product={left}
                side="left"
                newerSide={newerSide}
                onStepOlder={() => stepSide("left", "older")}
                onStepNewer={() => stepSide("left", "newer")}
                canStepOlder={Boolean(getGenerationStep(left, catalogProducts, "older", { excludeSlug: right?.fields?.slug }))}
                canStepNewer={Boolean(getGenerationStep(left, catalogProducts, "newer", { excludeSlug: right?.fields?.slug }))}
              />
              <div className="compare-gap-pill" role="status">
                {gapLabel || "Same-line comparison"}
              </div>
              <CompareHeroCard
                product={right}
                side="right"
                newerSide={newerSide}
                onStepOlder={() => stepSide("right", "older")}
                onStepNewer={() => stepSide("right", "newer")}
                canStepOlder={Boolean(getGenerationStep(right, catalogProducts, "older", { excludeSlug: left?.fields?.slug }))}
                canStepNewer={Boolean(getGenerationStep(right, catalogProducts, "newer", { excludeSlug: left?.fields?.slug }))}
              />
            </div>

            {diff?.upgrades?.length > 0 && (
              <section className="compare-upgrades" aria-labelledby="compare-upgrades-heading">
                <h3 id="compare-upgrades-heading">Key upgrades at a glance</h3>
                <ul className="compare-upgrade-pills">
                  {diff.upgrades.map((upgrade) => (
                    <li key={upgrade}>{upgrade}</li>
                  ))}
                </ul>
              </section>
            )}

            {diff?.categories?.length > 0 && (
              <section className="compare-diff" aria-labelledby="compare-diff-heading">
                <h3 id="compare-diff-heading">What's different</h3>
                {diff.categories.map((category) => (
                  <CompareCategoryRow
                    key={category.id}
                    category={category}
                    leftName={left?.fields?.productName}
                    rightName={right?.fields?.productName}
                    newerSide={newerSide}
                  />
                ))}
              </section>
            )}

            <div className="compare-sources">
              <CompareSource product={left} />
              <CompareSource product={right} />
            </div>
          </div>
        </div>
      </FocusTrap>
    </div>,
    document.body,
  );
}

function CompareHeroCard({ product, side, newerSide, onStepOlder, onStepNewer, canStepOlder, canStepNewer }) {
  if (!product) {
    return (
      <section className="compare-hero-card is-empty" aria-label={side === "left" ? "First model" : "Second model"}>
        <div className="compare-image-surface">
          <div className="compare-image-placeholder">Choose a generation</div>
        </div>
      </section>
    );
  }

  const imageUrl = getProductImageUrl(product);
  const status = product.fields.status;
  const isNewer = newerSide === side;

  return (
    <section className={`compare-hero-card ${isNewer ? "is-newer" : ""}`} aria-label={`${product.fields.productName} details`}>
      <div className="compare-stepper">
        <button type="button" className="compare-step-button" onClick={onStepOlder} disabled={!canStepOlder}>
          ← Older
        </button>
        <button type="button" className="compare-step-button" onClick={onStepNewer} disabled={!canStepNewer}>
          Newer →
        </button>
      </div>
      <div className="compare-image-surface">
        {imageUrl ? (
          <img
            className="compare-image"
            src={`${imageUrl}?fm=webp&h=360`}
            alt={`${product.fields.productName} product image`}
          />
        ) : (
          <div className="compare-image-placeholder">No image available</div>
        )}
      </div>
      <div className="compare-column-heading">
        <h3 className="compare-product-name">{product.fields.productName}</h3>
        <span className={`product-status-label ${status}-product`}>{statusLabels[status] ?? status}</span>
      </div>
      <p className="compare-release-date">{getProductReleaseDateLabel(product)}</p>
      {product.fields.description && <p className="compare-description">{product.fields.description}</p>}
    </section>
  );
}

function CompareCategoryRow({ category, leftName, rightName, newerSide }) {
  return (
    <article className="compare-category">
      <h4>
        <span className="material-symbols-outlined compare-category-icon" aria-hidden="true">
          {category.icon}
        </span>
        {category.label}
      </h4>
      <div className="compare-category-columns">
        <CompareFeatureList
          items={category.leftItems}
          counterpartShared={category.shared}
          newerOnly={newerSide === "left" ? category.newerOnly : []}
          label={leftName}
        />
        <CompareFeatureList
          items={category.rightItems}
          counterpartShared={category.shared}
          newerOnly={newerSide === "right" ? category.newerOnly : []}
          label={rightName}
        />
      </div>
      {category.shared.length > 0 && (
        <p className="compare-shared-note">Also on both: {category.shared.join(" · ")}</p>
      )}
    </article>
  );
}

function CompareFeatureList({ items, counterpartShared, newerOnly, label }) {
  const sharedKeys = new Set((counterpartShared ?? []).map(normalizeFeatureText));
  const newerKeys = new Set((newerOnly ?? []).map(normalizeFeatureText));
  const uniqueItems = (items ?? []).filter((item) => !sharedKeys.has(normalizeFeatureText(item)));

  return (
    <div className="compare-feature-list">
      <p className="compare-feature-list-label">{label}</p>
      {uniqueItems.length === 0 ? (
        <p className="compare-feature-empty">No unique highlights</p>
      ) : (
        <ul>
          {uniqueItems.map((item) => {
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

function CompareSource({ product }) {
  const source = getOfficialSource(product);
  if (!product || !source) {
    return <span className="compare-source-slot" />;
  }

  return (
    <a className="compare-source-link" href={source.url} target="_blank" rel="noopener noreferrer">
      {source.title}
    </a>
  );
}
