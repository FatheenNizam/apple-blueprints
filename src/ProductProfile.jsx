import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useContentfulLiveUpdates } from "@contentful/live-preview/react";
import { ContentfulLivePreview } from "@contentful/live-preview";
import { formatDistanceToNow } from "date-fns";
import { getCatalogHomePath, isBuyersGuidePath } from "./catalogView";
import { getEffectiveProductLine, getMainProductLineLabel } from "./productLineHierarchy";
import { formatProductHeroDate, getProductModalStatusPill, getProductShareUrl } from "./productModal";
import { ProductAvailabilityBadge, ProductStartingPrice } from "./ProductCommercial";
import { formatProductStartingPrice, getAvailability } from "./productPricing";
import { ReleaseCycleSection } from "./ReleaseCycleSection";
import { WhatsNew } from "./WhatsNew";
import { GenerationNav } from "./GenerationNav";
import { SourcesSection } from "./SourcesSection";
import { RelatedProducts } from "./RelatedProducts";
import { getAtAGlanceRows, getProductDateRows, getProductImageSrcSet, getProductImageUrl } from "./productFacts";

export function ProductProfile({ product }) {
  const updatedProduct = useContentfulLiveUpdates(product);
  const location = useLocation();
  const catalogHomePath = getCatalogHomePath(location.pathname);
  const catalogLabel = isBuyersGuidePath(location.pathname) ? "Buyer's Guide" : "Timeline";
  const productLine = getEffectiveProductLine(updatedProduct);
  const categoryLabel = getMainProductLineLabel(productLine);
  const availability = getAvailability(updatedProduct);
  const statusPill = getProductModalStatusPill(updatedProduct.fields.status, availability);
  const isRumored = updatedProduct.fields.status === "rumored";
  const heroDate = formatProductHeroDate(updatedProduct);
  const priceLabel = isRumored ? "" : formatProductStartingPrice(updatedProduct);
  const imageUrl = getProductImageUrl(updatedProduct);
  const glanceRows = getAtAGlanceRows(updatedProduct);
  const dateRows = getProductDateRows(updatedProduct);
  const relativeTime = updatedProduct?.sys?.updatedAt
    ? formatDistanceToNow(new Date(updatedProduct.sys.updatedAt), { addSuffix: true })
    : "";
  const [copyState, setCopyState] = useState("idle");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [updatedProduct?.fields?.slug]);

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
    <article className="section product-profile">
      <div className="product-profile-toolbar">
        <Link className="product-profile-back" to={catalogHomePath}>
          Back to {catalogLabel}
        </Link>
        <nav className="product-breadcrumb" aria-label="Breadcrumb">
          <ol>
            <li>
              <Link to={catalogHomePath}>{catalogLabel}</Link>
            </li>
            {categoryLabel && (
              <li>
                <span>{categoryLabel}</span>
              </li>
            )}
            <li aria-current="page">{updatedProduct.fields.productName}</li>
          </ol>
        </nav>
      </div>

      <div className="product-profile-panel">
        <header className="product-hero">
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
                <ProductAvailabilityBadge
                  availability={availability}
                  entryId={product.sys.id}
                  showDot={statusPill.dot}
                />
              )}
              {(heroDate || priceLabel) && (
                <div className="product-hero-facts">
                  {heroDate && <span className="product-hero-date">{heroDate}</span>}
                  {!isRumored && (
                    <ProductStartingPrice
                      amount={updatedProduct.fields.startingPrice}
                      entryId={product.sys.id}
                      className="product-hero-price"
                    />
                  )}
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
            {isRumored && (
              <p className="product-rumor-note">
                This product is rumored. Details can change, and Apple has not confirmed it.
                {heroDate ? ` Expected window: ${heroDate}.` : ""}
              </p>
            )}
            <div className="product-hero-actions">
              <button type="button" className="product-hero-action" onClick={handleCopyLink}>
                {copyState === "copied" ? "Copied" : "Copy link"}
              </button>
              <a
                href={`mailto:appleblueprints@gmail.com?subject=Edit%20request:%20${updatedProduct.fields.productName}&body=Please%20provide%20details%20of%20the%20edit%20you%20would%20like%20to%20make.`}
                target="_blank"
                rel="noopener noreferrer"
                className="product-hero-action"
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
          {imageUrl && (
            <div
              className="product-hero-media"
              {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "images" })}
            >
              <img
                className="product-image"
                src={`${imageUrl}?fm=webp&h=360`}
                srcSet={getProductImageSrcSet(imageUrl)}
                alt={`${updatedProduct.fields.productName} product image`}
              />
            </div>
          )}
        </header>

        <ReleaseCycleSection product={updatedProduct} />

        {updatedProduct.fields.features && (
          <div {...ContentfulLivePreview.getProps({ entryId: product.sys.id, fieldId: "features" })}>
            <WhatsNew features={updatedProduct.fields.features} status={updatedProduct.fields.status} />
          </div>
        )}

        {glanceRows.length > 0 && (
          <section className="product-facts" aria-labelledby="product-facts-heading">
            <h2 id="product-facts-heading">At a glance</h2>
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
            <h2 id="product-dates-heading">Dates</h2>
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

        <GenerationNav product={updatedProduct} />
        <RelatedProducts product={updatedProduct} />

        {relativeTime && <p className="product-profile-updated">Updated {relativeTime}</p>}
      </div>
    </article>
  );
}
