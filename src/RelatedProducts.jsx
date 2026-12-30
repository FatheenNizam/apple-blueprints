import React, { useContext, useMemo } from "react";
import { Link, useLocation } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getProductDetailPath } from "./catalogView";
import { getRelatedProducts } from "./relatedProducts";
import { formatProductStartingPrice } from "./productPricing";
import { getProductImageUrl } from "./productFacts";
import { getProductStatusBadge, getProductStatusLabel } from "./productModal";
import { getProductReleaseCycle } from "./releaseCycle";
import { imageVariant } from "./imageUrl";
import { PriceText } from "./PriceText.jsx";

export function RelatedProducts({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const location = useLocation();
  const related = useMemo(() => getRelatedProducts(product, catalogProducts), [product, catalogProducts]);

  if (related.length === 0) {
    return null;
  }

  return (
    <section className="related-products" aria-labelledby="related-products-heading">
      <h3 id="related-products-heading">Related products</h3>
      <ul className="related-products-grid">
        {related.map((item) => {
          const name = item.fields.productName;
          const imageUrl = getProductImageUrl(item);
          const price = item.fields.status === "rumored" ? "" : formatProductStartingPrice(item);
          const badge = getProductStatusBadge(item, getProductReleaseCycle(item, catalogProducts));
          const statusLabel = badge?.label || getProductStatusLabel(item.fields.status);

          return (
            <li key={item.sys.id}>
              <Link className="related-product-card" to={getProductDetailPath(item.fields.slug, location.pathname)}>
                {imageUrl ? (
                  <img
                    className="related-product-image"
                    src={imageVariant(imageUrl, { h: 180 })}
                    alt=""
                    width="120"
                    height="90"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="related-product-image is-empty" aria-hidden="true" />
                )}
                <span className="related-product-copy">
                  <span className="related-product-name">{name}</span>
                  {price && <span className="related-product-price">
                      <PriceText>{price}</PriceText>
                    </span>}
                  {!price && statusLabel && <span className="related-product-status">{statusLabel}</span>}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
