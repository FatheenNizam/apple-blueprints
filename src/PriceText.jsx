import React from "react";

const AMOUNT = /(\$\d[\d,]*(?:\.\d+)?)/;

// Only the amounts are set in medium weight. "From" and other words around them stay as they are.
export function PriceText({ children }) {
  return String(children ?? "")
    .split(AMOUNT)
    .map((part, index) =>
      index % 2 ? (
        <span key={index} className="price-amount">
          {part}
        </span>
      ) : (
        part
      ),
    );
}
