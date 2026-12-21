import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getGenerationNeighbors, getProductYear } from "./generationLineage";

export function GenerationNav({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const neighbors = useMemo(
    () => getGenerationNeighbors(product, catalogProducts),
    [product, catalogProducts],
  );

  if (!neighbors.previous && !neighbors.next) {
    return null;
  }

  return (
    <nav className="generation-nav is-compact" aria-label="Generation navigation">
      {neighbors.previous ? (
        <Link className="generation-nav-step" to={`/product/${neighbors.previous.fields.slug}`}>
          ← {neighbors.previous.fields.productName}
          {getProductYear(neighbors.previous) ? ` (${getProductYear(neighbors.previous)})` : ""}
        </Link>
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
      {neighbors.next ? (
        <Link className="generation-nav-step is-next" to={`/product/${neighbors.next.fields.slug}`}>
          {neighbors.next.fields.productName}
          {getProductYear(neighbors.next) ? ` (${getProductYear(neighbors.next)})` : ""} →
        </Link>
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
    </nav>
  );
}
