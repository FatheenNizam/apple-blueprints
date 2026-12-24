import React, { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { ProductLineIcon } from "./ProductLineIcon";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { ActiveFilterStrip, FilterEmptyState, SearchFilterToolbar } from "./ProductFilters";
import { ReleaseTimeline } from "./ReleaseTimeline";
import { getProductReleaseCycle, shouldShowBuyGuideSubline } from "./releaseCycle";
import { getProductDetailPath } from "./catalogView";
import { CatalogContext } from "./CatalogContext";
import { getBuyGuideCardPills, getProductStatusBadge } from "./productModal";
import { ProductAvailabilityPills } from "./ProductCommercial";
import { VerdictIcon } from "./VerdictIcon";
import { imageVariant } from "./imageUrl";

export function BuyGuide({ groups, categoryGroups }) {
  const categories = categoryGroups?.length ? categoryGroups : groups;

  if (!categories?.length) {
    return <div id="buy-guide" className="section buy-guide" />;
  }

  return (
    <div id="buy-guide" className="section buy-guide">
      <div className="buy-guide-header">
        <div className="buy-guide-intro">
          <h2>Buyer's Guide</h2>
          <p>See what's good to buy today and what's worth waiting for.</p>
        </div>
        <SearchFilterToolbar />
        <ActiveFilterStrip />
        <BuyGuideCategoryBar categories={categories} />
      </div>
      {groups?.length ? (
        groups.map((group) => (
          <section key={group.id} id={group.id} className="buy-guide-group" aria-labelledby={`buy-guide-${group.id}`}>
            <h3 id={`buy-guide-${group.id}`} className="buy-guide-group-title">
              <ProductLineIcon productLine={group.iconProductLine} />
              {group.label}
            </h3>
            <ul className="buy-guide-list">
              {group.subLines.map((cycle) => (
                <li key={cycle.productLine}>
                  <BuyGuideRow cycle={cycle} />
                </li>
              ))}
            </ul>
          </section>
        ))
      ) : (
        <FilterEmptyState />
      )}
    </div>
  );
}

function BuyGuideCategoryBar({ categories }) {
  const filters = useContext(ProductFiltersContext);
  const selectedLines = filters?.productLines ?? [];
  const isAllSelected = selectedLines.length === 0;

  return (
    <div className="buy-guide-categories" role="tablist" aria-label="Buyer's Guide categories">
      <button
        type="button"
        role="tab"
        aria-selected={isAllSelected}
        className={`buy-guide-category ${isAllSelected ? "is-selected" : ""}`}
        onClick={() => filters?.selectProductLineGroup(null)}
      >
        All
      </button>
      {categories.map((group) => {
        const groupLines = group.subLines.map((cycle) => cycle.productLine);
        const isSelected =
          groupLines.length > 0 &&
          selectedLines.length === groupLines.length &&
          groupLines.every((line) => selectedLines.includes(line));

        return (
          <button
            key={group.id}
            type="button"
            role="tab"
            aria-selected={isSelected}
            className={`buy-guide-category ${isSelected ? "is-selected" : ""}`}
            onClick={() => filters?.selectProductLineGroup(group.id)}
          >
            <ProductLineIcon productLine={group.iconProductLine} />
            {group.label}
          </button>
        );
      })}
    </div>
  );
}

function BuyGuideRow({ cycle }) {
  const catalogProducts = useContext(CatalogContext);
  const featured = cycle.latestProduct ?? cycle.upcomingSuccessor;
  const featuredProduct = catalogProducts.find((product) => product.fields?.slug === featured.slug) ?? {
    fields: { ...featured, productName: featured.name },
  };
  const availabilityBadge = getProductStatusBadge(
    featuredProduct,
    getProductReleaseCycle(featuredProduct, catalogProducts),
  );
  const availabilityPills = getBuyGuideCardPills(availabilityBadge);
  const showSubline = shouldShowBuyGuideSubline(featured.name, cycle.productLine);
  const priceLabel = featured.priceLabel || "";

  return (
    <Link to={getProductDetailPath(featured.slug, "/buyers-guide")} className="buy-guide-row">
      <div className="buy-guide-row-main">
        <div className="buy-guide-row-identity">
          <BuyGuideThumbnail src={featured.imageUrl} />
          <div className="buy-guide-row-copy">
            <p className="buy-guide-model">{featured.name.replace(/-/g, "\u2011")}</p>
            {showSubline && <p className="buy-guide-subline">{cycle.productLine}</p>}
          </div>
        </div>
        <div className="buy-guide-guidance">
          {priceLabel && <span className="buy-guide-price">{priceLabel}</span>}
          {availabilityPills.length > 0 && (
            <ProductAvailabilityPills pills={availabilityPills} label={availabilityBadge.label} />
          )}
          {cycle.verdictLabel && (
            <span className={`verdict-pill verdict-${cycle.verdict}`}><VerdictIcon verdict={cycle.verdict} />{cycle.verdictLabel}</span>
          )}
        </div>
      </div>
      {cycle.timeline && <ReleaseTimeline timeline={cycle.timeline} verdict={cycle.verdict} compact />}
      {cycle.footerLabel && <p className="buy-guide-footer">{cycle.footerLabel}</p>}
    </Link>
  );
}

function BuyGuideThumbnail({ src }) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return null;
  }

  const thumbnailSrc = src.includes("?") ? src : imageVariant(src, { h: 88 });

  return (
    <img
      className="buy-guide-thumb"
      src={thumbnailSrc}
      alt=""
      width={44}
      height={44}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
