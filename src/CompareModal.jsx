import React, { useContext, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import FocusTrap from "focus-trap-react";
import { CatalogContext } from "./CatalogContext";
import { CompareContext } from "./CompareContext";
import { ProductPicker } from "./ProductPicker";
import { statusLabels } from "./statusLabels";
import {
  formatReleaseGap,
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
            <h2 id="compare-modal-title">Compare</h2>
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
                onSelect={(slug) => compare.setCompareProduct("right", slug)}
              />
            </div>
          </div>
          <div className="compare-modal-body">
            <CompareColumn product={left} counterpart={right} side="left" />
            <CompareColumn product={right} counterpart={left} side="right" />
          </div>
        </div>
      </FocusTrap>
    </div>,
    document.body,
  );
}

function CompareColumn({ product, counterpart, side }) {
  if (!product) {
    return (
      <section className="compare-column is-empty" aria-label={side === "left" ? "Product A details" : "Product B details"}>
        <div className="compare-image-surface">
          <div className="compare-image-placeholder">Choose a product</div>
        </div>
        <p className="compare-empty-copy">Select a product to compare.</p>
      </section>
    );
  }

  const imageUrl = getProductImageUrl(product);
  const source = getOfficialSource(product);
  const gap = counterpart ? formatReleaseGap(counterpart, product) : "";
  const status = product.fields.status;
  const features = product.fields.features ?? [];

  return (
    <section className="compare-column" aria-label={`${product.fields.productName} details`}>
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
      {gap && <p className="compare-time-gap">{gap}</p>}
      {product.fields.description && <p className="compare-description">{product.fields.description}</p>}
      {features.length > 0 && (
        <div className="compare-features">
          <h4>Key features</h4>
          <ul>
            {features.map((feature) => (
              <li key={feature}>{feature}</li>
            ))}
          </ul>
        </div>
      )}
      {source && (
        <a className="compare-source-link" href={source.url} target="_blank" rel="noopener noreferrer">
          {source.title}
        </a>
      )}
    </section>
  );
}
