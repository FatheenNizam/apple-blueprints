import React, { useState } from "react";
import { Link } from "react-router-dom";
import { productIcons, noFillProductLines } from "./productIcons";
import { getEffectiveProductLine } from "./productLineHierarchy";
import { statusLabels } from "./statusLabels";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { ProductAvailabilityBadge, ProductStartingPrice, RumoredStatusBadge } from "./ProductCommercial";
import { formatProductStartingPrice, getAvailability } from "./productPricing";

export function ProductItem({ product }) {
  const updatedProduct = useContentfulLiveUpdates(product);
  const productLine = getEffectiveProductLine(updatedProduct);
  const status = updatedProduct.fields.status;
  const statusLabel = statusLabels[status] ?? status;
  const availability = getAvailability(updatedProduct);
  const priceLabel = formatProductStartingPrice(updatedProduct);
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Link
      to={"/product/" + updatedProduct.fields.slug}
      className={`${status}-product product-item`}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <span
        className={`material-symbols-outlined product-item-icon ${
          noFillProductLines.has(productLine) ? "material-symbols-rounded-no-fill" : ""
        }`}
        aria-hidden="true"
      >
        {productIcons[productLine]}
      </span>
      <span className="product-item-copy">
        <span
          className={`product-item-text ${isHovered ? "hovered-text" : ""}`}
          {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "productName" })}
        >
          {updatedProduct.fields.productName}
        </span>
        {(priceLabel || availability || status === "rumored") && (
          <span className="product-item-meta">
            <ProductStartingPrice amount={updatedProduct.fields.startingPrice} entryId={product.sys.id} />
            <ProductAvailabilityBadge availability={availability} entryId={product.sys.id} compact />
            {status === "rumored" && <RumoredStatusBadge compact />}
          </span>
        )}
      </span>
      {status !== "rumored" && <span className="visually-hidden">{statusLabel}</span>}
    </Link>
  );
}
