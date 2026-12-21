import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getGenerationNeighbors } from "./generationLineage";
import { getGenerationNavAccessibleName } from "./generationNavLabels";

function GenerationStep({ product, direction }) {
  const isNext = direction === "next";
  const accessibleName = getGenerationNavAccessibleName(direction, product);

  return (
    <Link
      className={`generation-nav-step ${isNext ? "is-next" : "is-previous"}`}
      to={`/product/${product.fields.slug}`}
      aria-label={accessibleName}
      title={accessibleName}
    >
      {!isNext && (
        <span className="generation-nav-arrow" aria-hidden="true">
          ←
        </span>
      )}
      <span>{isNext ? "Next model" : "Previous model"}</span>
      {isNext && (
        <span className="generation-nav-arrow" aria-hidden="true">
          →
        </span>
      )}
    </Link>
  );
}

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
        <GenerationStep product={neighbors.previous} direction="previous" />
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
      {neighbors.next ? (
        <GenerationStep product={neighbors.next} direction="next" />
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
    </nav>
  );
}
