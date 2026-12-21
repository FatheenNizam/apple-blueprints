import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { CompareContext } from "./CompareContext";
import { canCompareProduct, getDefaultCompareTarget, getGenerationNeighbors, getProductYear } from "./generationLineage";

export function GenerationNav({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const compare = useContext(CompareContext);
  const neighbors = useMemo(
    () => getGenerationNeighbors(product, catalogProducts),
    [product, catalogProducts],
  );
  const hasGenerationLinks = Boolean(neighbors.previous || neighbors.next);
  const canCompare = canCompareProduct(product, catalogProducts);

  if (!hasGenerationLinks && !canCompare) {
    return null;
  }

  const openCompare = (rightProduct) => {
    if (!rightProduct?.fields?.slug) {
      return;
    }

    compare.openCompare({
      leftSlug: product.fields.slug,
      rightSlug: rightProduct.fields.slug,
    });
  };

  return (
    <section className="generation-nav" aria-labelledby="generation-nav-heading">
      {hasGenerationLinks && (
        <>
          <h4 id="generation-nav-heading">Generation</h4>
          <div className="generation-nav-links">
            {neighbors.previous ? (
              <Link className="generation-nav-link" to={`/product/${neighbors.previous.fields.slug}`}>
                <span className="generation-nav-kicker">Previous generation</span>
                <span className="generation-nav-title">{neighbors.previous.fields.productName}</span>
                {getProductYear(neighbors.previous) && (
                  <span className="generation-nav-year">{getProductYear(neighbors.previous)}</span>
                )}
              </Link>
            ) : (
              <span className="generation-nav-link is-empty" aria-hidden="true" />
            )}
            {neighbors.next ? (
              <Link className="generation-nav-link is-next" to={`/product/${neighbors.next.fields.slug}`}>
                <span className="generation-nav-kicker">Next generation</span>
                <span className="generation-nav-title">{neighbors.next.fields.productName}</span>
                {getProductYear(neighbors.next) && (
                  <span className="generation-nav-year">{getProductYear(neighbors.next)}</span>
                )}
              </Link>
            ) : (
              <span className="generation-nav-link is-empty" aria-hidden="true" />
            )}
          </div>
        </>
      )}
      {!hasGenerationLinks && (
        <h4 id="generation-nav-heading" className="visually-hidden">
          Compare
        </h4>
      )}
      {canCompare && (
        <div className="generation-nav-actions">
          {neighbors.previous && (
            <button
              type="button"
              className="footer-button generation-compare-sibling"
              onClick={() => openCompare(neighbors.previous)}
            >
              Compare with {neighbors.previous.fields.productName}
            </button>
          )}
          {neighbors.next && (
            <button
              type="button"
              className="footer-button generation-compare-sibling"
              onClick={() => openCompare(neighbors.next)}
            >
              Compare with {neighbors.next.fields.productName}
            </button>
          )}
          {!neighbors.previous && !neighbors.next && (
            <button
              type="button"
              className="footer-button generation-compare-button"
              onClick={() => openCompare(getDefaultCompareTarget(product, catalogProducts))}
            >
              Compare generations
            </button>
          )}
        </div>
      )}
    </section>
  );
}
