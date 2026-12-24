import React, { useCallback, useContext, useEffect, useRef } from "react";
import { useLocation, useParams } from "react-router-dom";
import { router } from "./router";
import { ProductsDataContext } from "./ProductsDataContext";
import { CatalogContext } from "./CatalogContext";
import { Modal } from "./Modal";
import { ProductProfile } from "./ProductProfile";
import { getCatalogHomePath } from "./catalogView";
import { PageLocationContext } from "./PageLocationContext";

export function ProductPage() {
  const productsData = useContext(ProductsDataContext);
  const catalogProducts = useContext(CatalogContext);
  const location = useLocation();
  const openedFrom = useContext(PageLocationContext);

  const isCatalogLoaded = Array.isArray(productsData);
  const allProducts = productsData?.flatMap((year) => year.months.flatMap((month) => month.products));
  const { product: slug } = useParams();

  const product =
    catalogProducts?.find((item) => item.fields.slug === slug) ??
    allProducts?.find((item) => item.fields.slug === slug);

  const previouslyFocusedRef = useRef(null);

  useEffect(() => {
    previouslyFocusedRef.current = document.activeElement;

    return () => {
      const previouslyFocused = previouslyFocusedRef.current;
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, []);

  const closeModal = useCallback(() => {
    // A product link opened directly has no earlier page, so it closes to its own section.
    router.navigate(openedFrom ?? `${getCatalogHomePath(location.pathname)}${location.search}`);
  }, [openedFrom, location.pathname, location.search]);

  if (isCatalogLoaded && !product) {
    return null;
  }

  return (
    <Modal onDismiss={closeModal}>
      {product ? (
        <ProductProfile key={product.sys.id} product={product} onDismiss={closeModal} />
      ) : (
        <div id="loading-text">Loading product..</div>
      )}
    </Modal>
  );
}
