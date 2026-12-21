import React, { useContext, useState, useEffect } from "react";
import { ProductsDataContext } from "./ProductsDataContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { router } from "./router";
import { format, formatDistanceToNow, parseISO } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { useFocusOnUpdate } from "./useFocusOnUpdate";
import FocusTrap from "focus-trap-react";
import { ReleaseCycleSection } from "./ReleaseCycleSection";
import { WhatsNew } from "./WhatsNew";
import { GenerationNav } from "./GenerationNav";
import { getEffectiveProductLine } from "./productLineHierarchy";
import {
  formatProductHeroDate,
  getPrimaryProductSource,
  getProductShareUrl,
  getProductStatusLabel,
} from "./productModal";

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

  const [showRelativeTime, setShowRelativeTime] = useState(true);
  const [copyState, setCopyState] = useState("idle");

  const relativeTime = formatDistanceToNow(new Date(updatedProduct?.sys.updatedAt), { addSuffix: true });
  const actualDate = format(new Date(updatedProduct?.sys.updatedAt), "MMMM d, yyyy, h:mm a");
  const statusLabel = getProductStatusLabel(updatedProduct.fields.status);
  const heroDate = formatProductHeroDate(updatedProduct);
  const productLine = getEffectiveProductLine(updatedProduct);
  const primarySource = getPrimaryProductSource(updatedProduct);

  const handleClick = () => {
    setShowRelativeTime(!showRelativeTime);
  };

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
            <div className="top-buttons-container">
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
              <button type="button" className="fa-solid fa-xmark close-button" onClick={onDismiss} aria-label="Close" />
            </div>
            <div className="product-card-content">
              <header className="product-hero">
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
                <div className="product-hero-copy">
                  <div className="product-hero-meta">
                    {statusLabel && (
                      <div
                        className={`product-status-label ${updatedProduct.fields.status}-product`}
                        {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "status" })}
                      >
                        <div className="product-status-label-text">{statusLabel}</div>
                      </div>
                    )}
                    {heroDate && <span className="product-hero-date">{heroDate}</span>}
                    {productLine && <span className="product-hero-line">{productLine}</span>}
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
                  <div className="product-hero-actions">
                    {primarySource && (
                      <a
                        className="product-hero-action"
                        href={primarySource.fields.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Official source, ${primarySource.fields.title}`}
                      >
                        Official source ↗
                      </a>
                    )}
                    <button type="button" className="product-hero-action" onClick={handleCopyLink}>
                      {copyState === "copied" ? "Copied" : "Copy link"}
                    </button>
                    <span className="visually-hidden" aria-live="polite">
                      {copyState === "copied" ? "Product link copied" : ""}
                      {copyState === "error" ? "Unable to copy product link" : ""}
                    </span>
                  </div>
                </div>
              </header>
              {updatedProduct.fields.features && (
                <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "features" })}>
                  <WhatsNew features={updatedProduct.fields.features} />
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
              <ReleaseCycleSection product={updatedProduct} />
              {updatedProduct.fields.sources && (
                <div className="product-header sources-header">
                  <h4>Sources</h4>
                  <ul
                    className="product-sources"
                    {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "sources" })}
                  >
                    {updatedProduct.fields.sources.map((source) => (
                      <li key={source.fields.url}>
                        <a href={source.fields.url} target="_blank" rel="noopener noreferrer" className="source-link">
                          <span className="source-link-text">{source.fields.title}</span>
                          <i className="fa-solid fa-arrow-up-right-from-square source-link-icon" aria-hidden="true"></i>
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="footer-text last-updated-text">
                  Last updated{" "}
                  <button
                    type="button"
                    className="last-updated-time"
                    onClick={handleClick}
                    title="Click to toggle"
                    aria-label={`Toggle time format, ${showRelativeTime ? relativeTime : actualDate}`}
                  >
                    {showRelativeTime ? relativeTime : actualDate}
                  </button>
                </p>
              </div>
              <div>
                <a
                  href={`mailto:appleblueprints@gmail.com?subject=Edit%20request:%20${updatedProduct.fields.productName}&body=Please%20provide%20details%20of%20the%20edit%20you%20would%20like%20to%20make.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="product-card-button"
                  id="suggest-button"
                >
                  <i className="fas fa-wrench" aria-hidden="true"></i>&nbsp;&nbsp;Suggest edit
                </a>
              </div>
            </div>
            <GenerationNav product={updatedProduct} />
          </div>
        </div>
      </div>
    </FocusTrap>
  );
}

function useProductNavigation(product) {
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
      router.navigate(`/product/${nextProductSlug}`);
    }
  };

  const goToPreviousProduct = () => {
    if (previousProductSlug) {
      router.navigate(`/product/${previousProductSlug}`);
    }
  };

  return { goToNextProduct, goToPreviousProduct, nextProductSlug, previousProductSlug };
}

function ProductImage({ image, product }) {
  const updatedProduct = useContentfulLiveUpdates(product);

  return (
    <>
      <img
        key={image.fields.file.url}
        className="product-image"
        width={Math.min(300, image.fields.file.details.image.width)}
        style={{
          aspectRatio: `${image.fields.file.details.image.width}/${image.fields.file.details.image.height}`,
        }}
        src={image.fields.file.url + "?fm=webp&h=300"}
        srcSet={`${image.fields.file.url}?fm=webp&h=300 1x, ${image.fields.file.url}?fm=webp&h=600 2x, ${image.fields.file.url}?fm=webp&h=900 3x`}
        alt={`${updatedProduct.fields.productName} product image`}
      />
      <a
        className="product-image-source-link"
        href={image?.fields.description}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="View image source"
      >
        <span className="source-link-text">View image source</span>
        <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
      </a>
    </>
  );
}

function formatToUTCTime(date) {
  return format(toZonedTime(parseISO(date.split("T")[0]), "UTC"), "MMMM d, yyyy");
}
