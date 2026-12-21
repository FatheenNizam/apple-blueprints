import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { CompareContext } from "./CompareContext";
import { getGenerationNeighbors, getProductYear } from "./generationLineage";
import { getCompareLaunchState } from "./compareState";

export function GenerationNav({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const compare = useContext(CompareContext);
  const neighbors = useMemo(
    () => getGenerationNeighbors(product, catalogProducts),
    [product, catalogProducts],
  );
  const sibling = neighbors.previous ?? neighbors.next;
  const siblingDirection = neighbors.previous ? "previous" : neighbors.next ? "next" : null;
  const hasGenerationLinks = Boolean(neighbors.previous || neighbors.next);

  const openCompare = (rightProduct) => {
    const launch = getCompareLaunchState(product, catalogProducts);
    compare.openCompare({
      leftSlug: product.fields.slug,
      rightSlug: rightProduct?.fields?.slug ?? launch.rightSlug,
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
      <div className="generation-nav-actions">
        {sibling && (
          <button type="button" className="footer-button generation-compare-sibling" onClick={() => openCompare(sibling)}>
            Compare with {sibling.fields.productName}
          </button>
        )}
        <button
          type="button"
          className="footer-button generation-compare-button"
          onClick={() => openCompare(siblingDirection ? sibling : null)}
        >
          Compare
        </button>
      </div>
    </section>
  );
}
