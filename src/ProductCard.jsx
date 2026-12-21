import React, { useContext, useState, useEffect } from "react";
import { ProductsDataContext } from "./ProductsDataContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { useLocation } from "react-router-dom";
import { router } from "./router";
import { getProductDetailPath } from "./catalogView";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useFocusOnUpdate } from "./useFocusOnUpdate";
import FocusTrap from "focus-trap-react";
import { ReleaseCycleSection } from "./ReleaseCycleSection";
import { WhatsNew } from "./WhatsNew";
import { GenerationNav } from "./GenerationNav";
import { SourcesSection } from "./SourcesSection";
import { getEffectiveProductLine } from "./productLineHierarchy";
import { formatProductHeroDate, getProductModalStatusPill, getProductShareUrl } from "./productModal";
import { ProductAvailabilityBadge, ProductStartingPrice } from "./ProductCommercial";
import { formatProductStartingPrice, getAvailability } from "./productPricing";

export function ProductCard({ product, onDismiss }) {
  const { goToNextProduct, goToPreviousProduct, nextProductSlug, previousProductSlug } = useProductNavigation(product);
  const updatedProduct = useContentfulLiveUpdates(product);

  useEffect(() => {
    const handler = (event) => {
      switch (event.key) {
        case "Escape":
          onDismiss();
          break;
        case "ArrowLeft":
          goToPreviousProduct();
          break;
        case "ArrowRight":
          goToNextProduct();
          break;
      }
    };

    document.addEventListener("keydown", handler);

    return () => {
      document.removeEventListener("keydown", handler);
    };
  }, [goToNextProduct, goToPreviousProduct, onDismiss]);

  const [copyState, setCopyState] = useState("idle");
  const relativeTime = formatDistanceToNow(new Date(updatedProduct?.sys.updatedAt), { addSuffix: true });
  const heroDate = formatProductHeroDate(updatedProduct);
  const availability = getAvailability(updatedProduct);
  const statusPill = getProductModalStatusPill(updatedProduct.fields.status, availability);
  const priceLabel = formatProductStartingPrice(updatedProduct);
  const productLine = getEffectiveProductLine(updatedProduct);
  const familyLabel = productLine;

  const handleCopyLink = async () => {
    const shareUrl = getProductShareUrl(updatedProduct.fields.slug, window.location.origin);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  useEffect(() => {
    if (copyState === "idle") {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setCopyState("idle"), 2000);
    return () => window.clearTimeout(timeoutId);
  }, [copyState]);

  const focusRef = useFocusOnUpdate();
  const [isFocusTrapActive, setIsFocusTrapActive] = useState(false);

  useEffect(() => {
    setIsFocusTrapActive(true);
  }, []);

  return (
    <FocusTrap
      active={isFocusTrapActive}
      focusTrapOptions={{
        escapeDeactivates: false,
        allowOutsideClick: true,
        fallbackFocus: ".product-card-container",
      }}
    >
      <div ref={focusRef} tabIndex="0" className="section product-card-container">
        <div className="product-card-wrapper">
          <div id="previous-button" className="button-container">
            <button
              className="product-nav-button"
              onClick={goToPreviousProduct}
              style={{ visibility: previousProductSlug ? "visible" : "hidden" }}
              aria-label="Previous product"
              disabled={!previousProductSlug}
            >
              <i className="fa-solid fa-chevron-left" aria-hidden="true"></i>
            </button>
          </div>
          <div id="next-button" className="button-container">
            <button
              className="product-nav-button"
              onClick={goToNextProduct}
              style={{ visibility: nextProductSlug ? "visible" : "hidden" }}
              aria-label="Next product"
              disabled={!nextProductSlug}
            >
              <i className="fa-solid fa-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div className="product-card" role="dialog" aria-labelledby="product-title" aria-modal="true" tabIndex={-1}>
            <div className="product-card-chrome">
              <div className="mobile-nav-buttons-container mobile-nav">
                <button
                  className="fa-solid fa-chevron-left mobile-nav-button"
                  onClick={goToPreviousProduct}
                  disabled={!previousProductSlug}
                  aria-label="Previous product"
                />
                <button
                  className="fa-solid fa-chevron-right mobile-nav-button"
                  onClick={goToNextProduct}
                  disabled={!nextProductSlug}
                  aria-label="Next product"
                />
              </div>
              {familyLabel && <p className="product-card-family">{familyLabel}</p>}
              <button type="button" className="fa-solid fa-xmark close-button" onClick={onDismiss} aria-label="Close" />
            </div>
            <div className="product-card-content">
              <div className="product-hero">
                <div className="product-hero-copy">
                  <div className="product-hero-meta">
                    {statusPill?.field === "status" && (
                      <div
                        className={`product-status-label ${statusPill.tone}-product`}
                        {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "status" })}
                      >
                        {statusPill.dot && <span className="product-status-dot" aria-hidden="true" />}
                        <span className="product-status-label-text">{statusPill.label}</span>
                      </div>
                    )}
                    {statusPill?.field === "availability" && (
                      <ProductAvailabilityBadge
                        availability={availability}
                        entryId={product.sys.id}
                        showDot={statusPill.dot}
                      />
                    )}
                    {(heroDate || priceLabel) && (
                      <div className="product-hero-facts">
                        {heroDate && <span className="product-hero-date">{heroDate}</span>}
                        <ProductStartingPrice
                          amount={updatedProduct.fields.startingPrice}
                          entryId={product.sys.id}
                          className="product-hero-price"
                        />
                      </div>
                    )}
                  </div>
                  <h2
                    className="product-name"
                    id="product-title"
                    {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "productName" })}
                  >
                    {updatedProduct.fields.productName}
                  </h2>
                  <p
                    className="product-description"
                    {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "description" })}
                  >
                    {updatedProduct.fields.description}
                  </p>
                </div>
                {updatedProduct.fields.images && (
                  <div
                    className="product-hero-media"
                    {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "images" })}
                  >
                    {updatedProduct.fields.images.map((image) => (
                      <ProductImage key={image.sys.id} image={image} product={product} />
                    ))}
                  </div>
                )}
              </div>

              <ReleaseCycleSection product={updatedProduct} />

              {updatedProduct.fields.features && (
                <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "features" })}>
                  <WhatsNew features={updatedProduct.fields.features} status={updatedProduct.fields.status} />
                </div>
              )}

              <table className="date-list">
                <tbody>
                  <tr>
                    <td>Rumored</td>
                    <td>
                      {updatedProduct?.fields.rumoredDate ? formatToUTCTime(updatedProduct.fields.rumoredDate) : "N/A"}
                    </td>
                  </tr>
                  <tr>
                    <td>Announced</td>
                    <td>
                      {updatedProduct?.fields.announcedDate
                        ? formatToUTCTime(updatedProduct.fields.announcedDate)
                        : "N/A"}
                    </td>
                  </tr>
                  <tr>
                    <td>Released</td>
                    <td>
                      {updatedProduct?.fields.releasedDate
                        ? formatToUTCTime(updatedProduct.fields.releasedDate)
                        : "N/A"}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "sources" })}>
                <SourcesSection product={updatedProduct} />
              </div>
            </div>
            <div className="product-card-footer">
              <GenerationNav product={updatedProduct} />
              <div className="product-footer-meta">
                <span>Updated {relativeTime}</span>
                <span aria-hidden="true">·</span>
                <button type="button" className="product-footer-action" onClick={handleCopyLink}>
                  {copyState === "copied" ? "Copied" : "Copy link"}
                </button>
                <span aria-hidden="true">·</span>
                <a
                  href={`mailto:appleblueprints@gmail.com?subject=Edit%20request:%20${updatedProduct.fields.productName}&body=Please%20provide%20details%20of%20the%20edit%20you%20would%20like%20to%20make.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="product-footer-action"
                  id="suggest-button"
                >
                  Suggest edit
                </a>
                <span className="visually-hidden" aria-live="polite">
                  {copyState === "copied" ? "Product link copied" : ""}
                  {copyState === "error" ? "Unable to copy product link" : ""}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </FocusTrap>
  );
}

function useProductNavigation(product) {
  const location = useLocation();
  const productsData = useContext(ProductsDataContext);
  const productFilters = useContext(ProductFiltersContext);
  const allProducts = productsData?.flatMap((year) => year.months.flatMap((month) => month.products)) ?? [];
  const visibleProducts = productFilters?.visibleProducts ?? [];
  const currentSlug = product.fields.slug;
  const useFilteredNavigation =
    Boolean(productFilters?.isFiltered || productFilters?.sortOrder === "oldest") &&
    visibleProducts.some((item) => item.fields.slug === currentSlug);
  const navigationProducts = useFilteredNavigation ? visibleProducts : allProducts;
  const productSlugs = navigationProducts.map((item) => item.fields.slug);

  const currentProductIndex = productSlugs.indexOf(product.fields.slug);
  const nextProductSlug = productSlugs[currentProductIndex + 1];
  const previousProductSlug = productSlugs[currentProductIndex - 1];

  const goToNextProduct = () => {
    if (nextProductSlug) {
      router.navigate(getProductDetailPath(nextProductSlug, location.pathname));
    }
  };

  const goToPreviousProduct = () => {
    if (previousProductSlug) {
      router.navigate(getProductDetailPath(previousProductSlug, location.pathname));
    }
  };

  return { goToNextProduct, goToPreviousProduct, nextProductSlug, previousProductSlug };
}

function ProductImage({ image, product }) {
  const updatedProduct = useContentfulLiveUpdates(product);

  return (
    <img
      key={image.fields.file.url}
      className="product-image"
      src={image.fields.file.url + "?fm=webp&h=300"}
      srcSet={`${image.fields.file.url}?fm=webp&h=300 1x, ${image.fields.file.url}?fm=webp&h=600 2x, ${image.fields.file.url}?fm=webp&h=900 3x`}
      alt={`${updatedProduct.fields.productName} product image`}
    />
  );
}

function formatToUTCTime(date) {
  return format(toZonedTime(parseISO(date.split("T")[0]), "UTC"), "MMMM d, yyyy");
}
