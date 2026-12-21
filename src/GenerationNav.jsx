import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getGenerationNeighbors, getProductYear } from "./generationLineage";

function GenerationStep({ product, direction }) {
  const year = getProductYear(product);
  const name = product.fields.productName;
  const isNext = direction === "next";
  const kicker = `${isNext ? "Next" : "Previous"}${year ? ` · ${year}` : ""}`;
  return (
    <Link
      className={`generation-nav-step ${isNext ? "is-next" : "is-previous"}`}
      to={`/product/${product.fields.slug}`}
    >
      <span className="generation-nav-kicker">{kicker}</span>
      <span className="generation-nav-desktop">
        {isNext ? `${name}${year ? ` · ${year}` : ""} →` : `← ${name}${year ? ` · ${year}` : ""}`}
      </span>
      <span className="generation-nav-mobile">
        {isNext ? `${name}${year ? ` · ${year}` : ""} →` : `← ${name}${year ? ` · ${year}` : ""}`}
      </span>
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
    <nav className="generation-nav is-compact product-card-footer" aria-label="Generation navigation">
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
