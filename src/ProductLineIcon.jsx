import React from "react";
import { noFillProductLines, productIcons } from "./productIcons";

export function ProductLineIcon({ productLine }) {
  const icon = productIcons[productLine];

  if (!icon) {
    return null;
  }

  return (
    <span
      className={`material-symbols-outlined product-line-icon ${
        noFillProductLines.has(productLine) ? "material-symbols-rounded-no-fill" : ""
      }`}
      aria-hidden="true"
    >
      {icon}
    </span>
  );
}
