import { CONTACT_EMAIL } from "./contact";
import { Check, Columns2, ExternalLink, Flag, Link2, X } from "lucide-react";
import React, { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { formatDistanceToNow } from "date-fns";
import FocusTrap from "focus-trap-react";
import { useSwipeable } from "react-swipeable";
import { splitChipName } from "./chipName";
import { ProductsDataContext } from "./ProductsDataContext";
import { CatalogContext } from "./CatalogContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { router } from "./router";
import { getProductDetailPath } from "./catalogView";
import { buildComparePath } from "./compareCatalog";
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
import { CardDeal } from "./CardDeal";
import { getCardDeal } from "./cardDeals";
import { WhatsNew } from "./WhatsNew";
import { GenerationNav } from "./GenerationNav";
import { SourcesSection } from "./SourcesSection";
import { RelatedProducts } from "./RelatedProducts";
import { useFocusOnUpdate } from "./useFocusOnUpdate";
import { getAtAGlanceRows, getProductDateRows, getProductImageUrl } from "./productFacts";
import { getPopupImage, isPopupImageReady, keepOnlyPopupImages, preloadPopupImages } from "./popupImages";
import { showLoading } from "./eagerImages";
import { getProductUpdatedAt } from "./freshness";
import { PriceText } from "./PriceText.jsx";

// Filled in by the build (vite.config.js).
const CARD_DEALS = typeof __CARD_DEALS__ === "undefined" ? {} : __CARD_DEALS__;

export function ProductProfile({ product, onDismiss }) {
  const { goToNextProduct, goToPreviousProduct, nextProduct, previousProduct } =
    useProductNavigation(product);
  const updatedProduct = product;
  const catalogProducts = useContext(CatalogContext);
  const { name: titleName, chips } = splitChipName(updatedProduct.fields.productName);
  const cycle = getProductReleaseCycle(updatedProduct, catalogProducts);
  const statusPill = getProductStatusBadge(updatedProduct, cycle);
  const isRumored = updatedProduct.fields.status === "rumored";
  const heroDate = formatProductHeroDate(updatedProduct);
  const heroDateLabel = formatProductHeroDateLabel(updatedProduct);
  const priceLabel = isRumored ? "" : formatProductDetailPrice(updatedProduct);
  const imageUrl = getProductImageUrl(updatedProduct);
  const imageRef = usePopupImage(imageUrl, getProductImageUrl(nextProduct), getProductImageUrl(previousProduct));
  const amazon = getAmazonLink(updatedProduct, affiliates, amazonData.products);
  const deal = getCardDeal(CARD_DEALS, updatedProduct.fields.slug);
  const glanceRows = getAtAGlanceRows(updatedProduct, catalogProducts);
  const dateRows = getProductDateRows(updatedProduct);
  const updatedAt = getProductUpdatedAt(updatedProduct?.fields.slug);
  const relativeTime = updatedAt ? formatDistanceToNow(updatedAt, { addSuffix: true }) : "";
  const [copyState, setCopyState] = useState("idle");
  // Focus goes to the dialog itself, so screen readers announce which product is open.
  const dialogRef = useFocusOnUpdate();
  const contentRef = useRef(null);
  const [isFocusTrapActive, setIsFocusTrapActive] = useState(false);

  useEffect(() => {
    setIsFocusTrapActive(true);
  }, []);

  useEffect(() => {
    const handler = (event) => {
      if (event.key === "Escape") {
        onDismiss();
        return;
      }

      // Modified arrows belong to the browser (back and forward) or to text selection.
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || isTypingTarget(event.target)) {
        return;
      }

      if (event.key === "ArrowLeft" && !event.shiftKey) {
        goToPreviousProduct();
      } else if (event.key === "ArrowRight" && !event.shiftKey) {
        goToNextProduct();
      } else {
        scrollFromOutside(event, dialogRef.current, contentRef.current);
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

  // Touch only: a clear sideways swipe on the card moves to the previous or next product.
  const swipeHandlers = useSwipeable({
    delta: 60,
    onSwipedLeft: (swipe) => isSidewaysSwipe(swipe) && goToNextProduct(),
    onSwipedRight: (swipe) => isSidewaysSwipe(swipe) && goToPreviousProduct(),
  });

  const swipeRef = swipeHandlers.ref;
  const setDialog = useCallback(
    (node) => {
      swipeRef(node);
      dialogRef.current = node;
    },
    [swipeRef, dialogRef],
  );

  return (
    <FocusTrap
      active={isFocusTrapActive}
      focusTrapOptions={{
        escapeDeactivates: false,
        allowOutsideClick: true,
        preventScroll: true,
        initialFocus: () => dialogRef.current,
        fallbackFocus: () => dialogRef.current,
        // ProductPage returns focus to the link that opened the pop-up.
        returnFocusOnDeactivate: false,
      }}
    >
      <div className="section product-card-container product-profile">
        <div
          {...swipeHandlers}
          // The swipe handlers bring their own ref, so both need to be given the element.
          ref={setDialog}
          className="product-card"
          role="dialog"
          aria-labelledby={chips.length ? "product-title product-chips" : "product-title"}
          aria-modal="true"
          tabIndex={-1}
        >
          <button type="button" className="close-button product-close-button" onClick={onDismiss} aria-label="Close">
            <X aria-hidden="true" />
          </button>
          <div ref={contentRef} className="product-card-content">
            <div className="product-top">
              <div className="product-hero-meta">
                {statusPill?.field === "status" && (
                  <div
                    className={`product-status-label ${statusPill.tone}-product`}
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
              <div className="product-hero">
                <div className="product-hero-copy">
                  <h2
                    className="product-name"
                    id="product-title"
                  >
                    {titleName}
                  </h2>
                  {chips.length > 0 && (
                    <p className="product-chips" id="product-chips">
                      {chips.join(" · ")}
                    </p>
                  )}
                  <p
                    className="product-description"
                  >
                    {updatedProduct.fields.description}
                  </p>
                  {isRumored && (
                    <p className="product-rumor-note">
                      This product is rumored. Details can change, and Apple has not confirmed it.
                      {heroDate ? ` Expected window: ${heroDate}.` : ""}
                    </p>
                  )}
                  {deal ? (
                    <CardDeal deal={deal} />
                  ) : amazon && (
                    <div className="product-amazon">
                      <a
                        className="product-amazon-link"
                        href={amazon.href}
                        target="_blank"
                        rel={amazon.rel}
                        onClick={() => trackAmazonClick(updatedProduct, "product")}
                      >
                        <span>{AMAZON_LABEL}</span>
                        <ExternalLink aria-hidden="true" />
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
                    <span className="visually-hidden" aria-live="polite">
                      {copyState === "copied" ? "Product link copied" : ""}
                      {copyState === "error" ? "Unable to copy product link" : ""}
                    </span>
                  </div>
                </div>
                {imageUrl && (
                  <div
                    className="product-hero-media"
                  >
                    <img
                      ref={imageRef}
                      className="product-image"
                      {...getPopupImage(imageUrl)}
                      decoding={isPopupImageReady(imageUrl) ? "sync" : "async"}
                      fetchpriority="high"
                      alt={`${updatedProduct.fields.productName} product image`}
                    />
                  </div>
                )}
              </div>
            </div>

            <ReleaseCycleSection product={updatedProduct} />

            {updatedProduct.fields.features && (
              <div>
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
                        <td>
                          <PriceText>{row.value}</PriceText>
                        </td>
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

            <div>
              <SourcesSection product={updatedProduct} />
            </div>

            <RelatedProducts product={updatedProduct} />
            <div className="product-profile-meta">
              {relativeTime && <p className="product-profile-updated">Updated {relativeTime}</p>}
              <a
                href={getReportIssueLink(updatedProduct)}
                target="_blank"
                rel="noopener noreferrer"
                className="external-text-link"
                id="suggest-button"
              >
                <Flag aria-hidden="true" />
                Report an issue
              </a>
            </div>
          </div>
          <div className="product-card-footer">
            <GenerationNav product={updatedProduct} />
          </div>
        </div>
      </div>
    </FocusTrap>
  );
}

function isTypingTarget(target) {
  return Boolean(target?.isContentEditable) || ["INPUT", "TEXTAREA", "SELECT"].includes(target?.tagName);
}

// Scroll keys only reach what holds focus. With focus on the dialog, Close or the footer, pass them to the text.
function scrollFromOutside(event, dialog, content) {
  const { target, key, shiftKey } = event;
  if (!content || !dialog?.contains(target) || content.contains(target)) {
    return;
  }

  const page = content.clientHeight * 0.85;
  // Space presses a focused button, so it scrolls only from the dialog itself.
  const steps = {
    ArrowUp: shiftKey ? null : -40,
    ArrowDown: shiftKey ? null : 40,
    PageUp: -page,
    PageDown: page,
    Home: -content.scrollHeight,
    End: content.scrollHeight,
    " ": target === dialog ? (shiftKey ? -page : page) : null,
  };

  if (steps[key]) {
    event.preventDefault();
    content.scrollBy({ top: steps[key] });
  }
}

function isSidewaysSwipe({ absX, absY, event }) {
  // Not while zoomed in (the finger is panning the page) and not on a mostly vertical scroll.
  return event.type.startsWith("touch") && absX > absY * 1.5 && (window.visualViewport?.scale ?? 1) <= 1.01;
}

// The open product's picture comes first; its neighbours are fetched once it has arrived.
function usePopupImage(url, nextUrl, previousUrl) {
  const ref = useRef(null);
  const [settled, setSettled] = useState(false);

  useLayoutEffect(() => {
    const img = ref.current;
    if (!img || img.complete) {
      setSettled(true);
      return undefined;
    }
    showLoading(img);
    const done = () => setSettled(true);
    img.addEventListener("load", done);
    img.addEventListener("error", done);
    return () => {
      img.removeEventListener("load", done);
      img.removeEventListener("error", done);
    };
  }, [url]);

  useEffect(() => {
    keepOnlyPopupImages([url, nextUrl, previousUrl]);
    if (settled) {
      preloadPopupImages([nextUrl, previousUrl]);
    }
  }, [settled, url, nextUrl, previousUrl]);

  return ref;
}

// Opens an email that already names the product and its page, so a reader only has to say what is wrong.
function getReportIssueLink(product) {
  const { productName, slug } = product.fields;
  const body = [
    "Hi Apple Blueprints,",
    "",
    "I found an issue on this page:",
    `https://appleblueprints.com/product/${slug}`,
    "",
    "What's wrong:",
    "",
    "",
    "What it should say (add a source link if you have one):",
    "",
    "",
    "Thanks!",
  ].join("\r\n");

  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(`Issue with ${productName}`)}&body=${encodeURIComponent(body)}`;
}

function useProductNavigation(product) {
  const location = useLocation();
  const catalogProducts = useContext(CatalogContext);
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

  const findProduct = (slug) =>
    slug &&
    (catalogProducts?.find((item) => item.fields.slug === slug) ??
      navigationProducts.find((item) => item.fields.slug === slug));

  return {
    goToNextProduct,
    goToPreviousProduct,
    nextProduct: findProduct(nextProductSlug),
    previousProduct: findProduct(previousProductSlug),
  };
}
