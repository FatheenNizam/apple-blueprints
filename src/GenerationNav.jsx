import React, { useContext, useMemo } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getGenerationNeighbors } from "./generationLineage";
import { getGenerationNavAccessibleName } from "./generationNavLabels";
import { getProductDetailPath } from "./catalogView";

function GenerationStep({ product, direction }) {
  const location = useLocation();
  const isNext = direction === "next";
  const accessibleName = getGenerationNavAccessibleName(direction, product);

  return (
    <Link
      className={`generation-nav-step ${isNext ? "is-next" : "is-previous"}`}
      to={getProductDetailPath(product.fields.slug, location.pathname)}
      aria-label={accessibleName}
      title={accessibleName}
    >
      {!isNext && (
        <span className="generation-nav-arrow" aria-hidden="true">
          <ArrowLeft />
        </span>
      )}
      <span>{isNext ? "Next model" : "Previous model"}</span>
      {isNext && (
        <span className="generation-nav-arrow" aria-hidden="true">
          <ArrowRight />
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
