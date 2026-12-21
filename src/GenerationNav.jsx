import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getGenerationNeighbors, getProductYear, getSameLineProducts, getShortGenerationLabel } from "./generationLineage";

function GenerationStep({ product, direction, siblingNames }) {
  const year = getProductYear(product);
  const name = product.fields.productName;
  const shortName = getShortGenerationLabel(name, siblingNames);
  const isNext = direction === "next";
  const kicker = `${isNext ? "Next" : "Previous"}${year ? ` · ${year}` : ""}`;
  const accessibleName = `${isNext ? "Next" : "Previous"} generation, ${name}${year ? `, ${year}` : ""}`;

  return (
    <Link
      className={`generation-nav-step ${isNext ? "is-next" : "is-previous"}`}
      to={`/product/${product.fields.slug}`}
      aria-label={accessibleName}
    >
      <span className="generation-nav-kicker">{kicker}</span>
      <span className="generation-nav-desktop">
        {isNext ? `${name}${year ? ` · ${year}` : ""} →` : `← ${name}${year ? ` · ${year}` : ""}`}
      </span>
      <span className="generation-nav-mobile">
        {isNext ? `${shortName} →` : `← ${shortName}`}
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
  const siblingNames = useMemo(
    () => getSameLineProducts(product, catalogProducts).map((item) => item.fields?.productName).filter(Boolean),
    [product, catalogProducts],
  );

  if (!neighbors.previous && !neighbors.next) {
    return null;
  }

  return (
    <nav className="generation-nav is-compact" aria-label="Generation navigation">
      {neighbors.previous ? (
        <GenerationStep product={neighbors.previous} direction="previous" siblingNames={siblingNames} />
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
      {neighbors.next ? (
        <GenerationStep product={neighbors.next} direction="next" siblingNames={siblingNames} />
      ) : (
        <span className="generation-nav-step is-empty" aria-hidden="true" />
      )}
    </nav>
  );
}
