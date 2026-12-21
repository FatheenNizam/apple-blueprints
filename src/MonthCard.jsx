import React from "react";
import { parse } from "date-fns";
import { ProductItem } from "./ProductItem";

export function MonthCard({ month, products, year }) {
  if (month === "unknown" && products.length === 0) {
    return null;
  }

  const currentYear = new Date().getFullYear();
  const today = new Date();
  const currentMonth = today.getMonth() + 1;
  const monthDate = parse(`${month} ${year}`, "MMMM yyyy", new Date());

  const isCurrentMonth = monthDate.getFullYear() === currentYear && monthDate.getMonth() + 1 === currentMonth;

  return (
    <ul className="month-card">
      <li>
        <h3 className={`month-label ${isCurrentMonth ? "text-highlight" : ""}`}>{month}</h3>
      </li>
      {products.map((product) => (
        <li key={product.sys.id} className="product-list-item">
          <ProductItem product={product} />
        </li>
      ))}
    </ul>
  );
}
