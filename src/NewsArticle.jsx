import React, { useCallback, useContext } from "react";
import { useParams } from "react-router-dom";
import { ProductsDataContext } from "./ProductsDataContext";

export function NewsArticle() {
  const productsData = useContext(ProductsDataContext);

  const allProducts = productsData?.flatMap((year) => year.months.flatMap((month) => month.products));
  const { product: slug } = useParams();

  const product = allProducts?.find((product) => product.fields.slug === slug);

  return <div>News Article</div>;
}
