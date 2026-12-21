import React, { useState } from "react";
import { Link } from "react-router-dom";
import { productIcons, noFillProductLines } from "./productIcons";
import { getEffectiveProductLine } from "./productLineHierarchy";
import { statusLabels } from "./statusLabels";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";

export function ProductItem({ product }) {
  const updatedProduct = useContentfulLiveUpdates(product);
  const productLine = getEffectiveProductLine(updatedProduct);
  const status = updatedProduct.fields.status;
  const statusLabel = statusLabels[status] ?? status;
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Link
      to={"/product/" + updatedProduct.fields.slug}
      className={`${status}-product product-item`}
      aria-label={`${updatedProduct.fields.productName}, ${statusLabel}`}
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
      <span
        className={`product-item-text ${isHovered ? "hovered-text" : ""}`}
        {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "productName" })}
      >
        {updatedProduct.fields.productName}
      </span>
      <span className="visually-hidden">{statusLabel}</span>
    </Link>
  );
}
