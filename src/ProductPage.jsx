import React, { useContext } from "react";
import { useParams } from "react-router-dom";
import { ProductsDataContext } from "./ProductsDataContext";
import { CatalogContext } from "./CatalogContext";
import { ProductProfile } from "./ProductProfile";
import { ProductProfileSkeleton } from "./ProductProfileSkeleton";

export function ProductPage() {
  const productsData = useContext(ProductsDataContext);
  const catalogProducts = useContext(CatalogContext);
  const isCatalogLoaded = Array.isArray(productsData);
  const allProducts = productsData?.flatMap((year) => year.months.flatMap((month) => month.products));
  const { product: slug } = useParams();

  const product =
    catalogProducts?.find((item) => item.fields.slug === slug) ??
    allProducts?.find((item) => item.fields.slug === slug);

  if (!isCatalogLoaded) {
    return <ProductProfileSkeleton />;
  }

  if (!product) {
    return null;
  }

  return <ProductProfile key={product.sys.id} product={product} />;
}
