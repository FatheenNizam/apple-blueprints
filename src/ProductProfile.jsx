import { CONTACT_EMAIL } from "./contact";
import { Check, ChevronLeft, ChevronRight, Columns2, ExternalLink, Link2, Pencil, X } from "lucide-react";
import React, { useContext, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { formatDistanceToNow } from "date-fns";
import FocusTrap from "focus-trap-react";
import { ProductsDataContext } from "./ProductsDataContext";
import { CatalogContext } from "./CatalogContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { router } from "./router";
import { getProductDetailPath } from "./catalogView";
import { buildComparePath } from "./compareCatalog";
import { getEffectiveProductLine, getMainProductLineLabel } from "./productLineHierarchy";
import {
  formatProductHeroDate,
  formatProductHeroDateLabel,
  getProductShareUrl,
  getProductStatusBadge,
} from "./productModal";
import { getProductReleaseCycle } from "./releaseCycle";
import { ProductAvailabilityPills, ProductPriceNotes, ProductStartingPrice } from "./ProductCommercial";
import { formatProductDetailPrice } from "./productPricing";
import { AMAZON_LABEL, AMAZON_STATEMENT, getAmazonLink, trackAmazonClick } from "./amazonLink";
import affiliates from "./data/affiliates.json";
import amazonData from "./data/amazon.json";
import { ReleaseCycleSection } from "./ReleaseCycleSection";
import { WhatsNew } from "./WhatsNew";
import { GenerationNav } from "./GenerationNav";
import { SourcesSection } from "./SourcesSection";
import { RelatedProducts } from "./RelatedProducts";
import { useFocusOnUpdate } from "./useFocusOnUpdate";
import { getAtAGlanceRows, getProductDateRows, getProductImageSrcSet, getProductImageUrl } from "./productFacts";

export function ProductProfile({ product, onDismiss }) {
  const { goToNextProduct, goToPreviousProduct, nextProductSlug, previousProductSlug } = useProductNavigation(product);
  const updatedProduct = useContentfulLiveUpdates(product);
  const catalogProducts = useContext(CatalogContext);
  const productLine = getEffectiveProductLine(updatedProduct);
  const categoryLabel = getMainProductLineLabel(productLine);
  const cycle = getProductReleaseCycle(updatedProduct, catalogProducts);
  const statusPill = getProductStatusBadge(updatedProduct, cycle);
  const isRumored = updatedProduct.fields.status === "rumored";
  const heroDate = formatProductHeroDate(updatedProduct);
  const heroDateLabel = formatProductHeroDateLabel(updatedProduct);
  const priceLabel = isRumored ? "" : formatProductDetailPrice(updatedProduct);
  const imageUrl = getProductImageUrl(updatedProduct);
  const amazon = getAmazonLink(updatedProduct, affiliates, amazonData.products);
  const glanceRows = getAtAGlanceRows(updatedProduct, catalogProducts);
  const dateRows = getProductDateRows(updatedProduct);
  const relativeTime = updatedProduct?.sys?.updatedAt
    ? formatDistanceToNow(new Date(updatedProduct.sys.updatedAt), { addSuffix: true })
    : "";
  const [copyState, setCopyState] = useState("idle");
  const focusRef = useFocusOnUpdate();
  const [isFocusTrapActive, setIsFocusTrapActive] = useState(false);

  useEffect(() => {
    setIsFocusTrapActive(true);
  }, []);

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
        default:
          break;
      }
    };

    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [goToNextProduct, goToPreviousProduct, onDismiss]);

  useEffect(() => {
    if (copyState === "idle") {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setCopyState("idle"), 2000);
    return () => window.clearTimeout(timeoutId);
  }, [copyState]);

  const handleCopyLink = async () => {
    const shareUrl = getProductShareUrl(updatedProduct.fields.slug, window.location.origin);
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

  return (
    <FocusTrap
      active={isFocusTrapActive}
      focusTrapOptions={{
        escapeDeactivates: false,
        allowOutsideClick: true,
        fallbackFocus: ".product-card-container",
      }}
    >
      <div ref={focusRef} tabIndex="0" className="section product-card-container product-profile">
        <div className="product-card-wrapper">
          <div id="previous-button" className="button-container">
            <button
              className="product-nav-button"
              onClick={goToPreviousProduct}
              style={{ visibility: previousProductSlug ? "visible" : "hidden" }}
              aria-label="Previous product"
              disabled={!previousProductSlug}
            >
              <ChevronLeft aria-hidden="true" />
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
              <ChevronRight aria-hidden="true" />
            </button>
          </div>
          <div className="product-card" role="dialog" aria-labelledby="product-title" aria-modal="true" tabIndex={-1}>
            <div className="product-card-chrome">
              <div className="mobile-nav-buttons-container mobile-nav">
                <button
                  className="mobile-nav-button"
                  onClick={goToPreviousProduct}
                  disabled={!previousProductSlug}
                  aria-label="Previous product"
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  className="mobile-nav-button"
                  onClick={goToNextProduct}
                  disabled={!nextProductSlug}
                  aria-label="Next product"
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
              {categoryLabel && <p className="product-card-family">{categoryLabel}</p>}
              <button type="button" className="close-button" onClick={onDismiss} aria-label="Close">
                <X aria-hidden="true" />
              </button>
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
                    {statusPill?.field === "availability" && !isRumored && (
                      <ProductAvailabilityPills
                        pills={statusPill.pills}
                        label={statusPill.label}
                        entryId={product.sys.id}
                      />
                    )}
                    {(heroDateLabel || priceLabel) && (
                      <div className="product-hero-facts">
                        {heroDateLabel && <span className="product-hero-date">{heroDateLabel}</span>}
                        {!isRumored && (
                          <ProductStartingPrice
                            product={updatedProduct}
                            entryId={product.sys.id}
                            className="product-hero-price"
                          />
                        )}
                      </div>
                    )}
                    {!isRumored && <ProductPriceNotes product={updatedProduct} />}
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
                  {isRumored && (
                    <p className="product-rumor-note">
                      This product is rumored. Details can change, and Apple has not confirmed it.
                      {heroDate ? ` Expected window: ${heroDate}.` : ""}
                    </p>
                  )}
                  {amazon && (
                    <div className="product-amazon">
                      <a
                        className="product-hero-action"
                        href={amazon.href}
                        target="_blank"
                        rel={amazon.rel}
                        onClick={() => trackAmazonClick(updatedProduct, "product")}
                      >
                        <ExternalLink aria-hidden="true" />
                        <span>{AMAZON_LABEL}</span>
                        <span className="visually-hidden"> (opens in a new tab)</span>
                      </a>
                      <p className="product-amazon-note">{AMAZON_STATEMENT}</p>
                    </div>
                  )}
                  <div className="product-hero-actions">
                    <button type="button" className="product-hero-action" onClick={handleCopyLink}>
                      {copyState === "copied" ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
                      <span>{copyState === "copied" ? "Copied" : "Copy link"}</span>
                    </button>
                    <Link className="product-hero-action" to={buildComparePath([updatedProduct.fields.slug])}>
                      <Columns2 aria-hidden="true" />
                      <span>Compare</span>
                    </Link>
                    <a
                      href={`mailto:${CONTACT_EMAIL}?subject=Edit%20request:%20${updatedProduct.fields.productName}&body=Please%20provide%20details%20of%20the%20edit%20you%20would%20like%20to%20make.`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="product-hero-action"
                      id="suggest-button"
                    >
                      <Pencil aria-hidden="true" />
                      <span>Suggest edit</span>
                    </a>
                    <span className="visually-hidden" aria-live="polite">
                      {copyState === "copied" ? "Product link copied" : ""}
                      {copyState === "error" ? "Unable to copy product link" : ""}
                    </span>
                  </div>
                </div>
                {imageUrl && (
                  <div
                    className="product-hero-media"
                    {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "images" })}
                  >
                    <img
                      className="product-image"
                      src={`${imageUrl}?fm=webp&h=300`}
                      srcSet={getProductImageSrcSet(imageUrl)}
                      alt={`${updatedProduct.fields.productName} product image`}
                    />
                  </div>
                )}
              </div>

              <ReleaseCycleSection product={updatedProduct} />

              {updatedProduct.fields.features && (
                <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "features" })}>
                  <WhatsNew features={updatedProduct.fields.features} status={updatedProduct.fields.status} />
                </div>
              )}

              {glanceRows.length > 0 && (
                <section className="product-facts" aria-labelledby="product-facts-heading">
                  <h3 id="product-facts-heading">At a glance</h3>
                  <table className="product-facts-table">
                    <tbody>
                      {glanceRows.map((row) => (
                        <tr key={row.label}>
                          <th scope="row">{row.label}</th>
                          <td>{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              {dateRows.length > 0 && (
                <section className="product-dates" aria-labelledby="product-dates-heading">
                  <h3 id="product-dates-heading">Dates</h3>
                  <table className="product-dates-table">
                    <tbody>
                      {dateRows.map((row) => (
                        <tr key={row.label}>
                          <th scope="row">{row.label}</th>
                          <td>{row.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </section>
              )}

              <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "sources" })}>
                <SourcesSection product={updatedProduct} />
              </div>

              <RelatedProducts product={updatedProduct} />
              {relativeTime && <p className="product-profile-updated">Updated {relativeTime}</p>}
            </div>
            <div className="product-card-footer">
              <GenerationNav product={updatedProduct} />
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
