import React, { useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { BUYERS_GUIDE_PATH, getProductDetailPath } from "./catalogView";
import {
  ALL_CATEGORIES_LABEL,
  BUDGET_TIERS,
  EXPLORE_HEADING,
  EXPLORE_INTRO,
  formatCurrentModelCount,
  getBudgetExploreProducts,
  getComingSoonExploreProducts,
  getCurrentExploreProducts,
  getExploreCategoryCounts,
  getExploreCategoryGroups,
  getExploreImageSrc,
  getExploreImageSrcSet,
  groupExploreProductsByCategory,
} from "./exploreCatalog";
import { getProductImageUrl } from "./productFacts";
import {
  formatProductHeroDate,
  getExploreCardPills,
  getProductStatusBadge,
  getProductStatusLabel,
} from "./productModal";
import { formatProductStartingPrice } from "./productPricing";
import { ProductAvailabilityPills } from "./ProductCommercial";
import { ProductLineIcon } from "./ProductLineIcon";
import { buildReleaseCycleIndex, getProductReleaseCycle } from "./releaseCycle";
import { VerdictIcon } from "./VerdictIcon";
import { PriceText } from "./PriceText.jsx";

export function Explore({ products }) {
  const location = useLocation();
  const [categoryId, setCategoryId] = useState(null);
  const [budgetCategoryId, setBudgetCategoryId] = useState(null);
  const [budgetTierId, setBudgetTierId] = useState(BUDGET_TIERS[0].id);
  const catalog = products ?? [];
  const categories = useMemo(() => getExploreCategoryGroups(), []);
  const categoryCounts = useMemo(() => getExploreCategoryCounts(catalog), [catalog]);
  const currentProducts = useMemo(() => getCurrentExploreProducts(catalog, categoryId), [catalog, categoryId]);
  const comingSoonProducts = useMemo(() => getComingSoonExploreProducts(catalog, categoryId), [catalog, categoryId]);
  const currentGroups = useMemo(() => groupExploreProductsByCategory(currentProducts), [currentProducts]);
  const comingSoonGroups = useMemo(() => groupExploreProductsByCategory(comingSoonProducts), [comingSoonProducts]);
  const budgetProducts = useMemo(
    () => getBudgetExploreProducts(catalog, { categoryId: budgetCategoryId, tierId: budgetTierId }),
    [catalog, budgetCategoryId, budgetTierId],
  );
  const releaseCycleIndex = useMemo(() => buildReleaseCycleIndex(catalog), [catalog]);
  const selectedCategory = categories.find((group) => group.id === categoryId) ?? null;

  const selectCategory = (nextCategoryId) => {
    setCategoryId(nextCategoryId);
    if (nextCategoryId) {
      setBudgetCategoryId(nextCategoryId);
      const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
      window.requestAnimationFrame(() => {
        document.getElementById("explore-available")?.scrollIntoView({
          block: "start",
          behavior: reduceMotion ? "auto" : "smooth",
        });
      });
    }
  };

  return (
    <div id="explore" className="section explore-page">
      <div className="explore-header">
        <div className="buy-guide-intro">
          <h2>{EXPLORE_HEADING}</h2>
          <p>{EXPLORE_INTRO}</p>
        </div>
      </div>

      <section className="explore-section" aria-labelledby="explore-categories-heading">
        <div className="explore-section-heading">
          <h3 id="explore-categories-heading">Browse by category</h3>
          {categoryId && (
            <button type="button" className="explore-reset" onClick={() => selectCategory(null)}>
              {ALL_CATEGORIES_LABEL}
            </button>
          )}
        </div>
        <ul className="explore-category-grid">
          {categories.map((group) => {
            const selected = categoryId === group.id;
            return (
              <li key={group.id}>
                <button
                  type="button"
                  className={`explore-category-tile${selected ? " is-selected" : ""}`}
                  aria-pressed={selected}
                  onClick={() => selectCategory(selected ? null : group.id)}
                >
                  <ProductLineIcon productLine={group.iconProductLine} />
                  <span className="explore-category-label">{group.label}</span>
                  <span className="explore-category-count">{formatCurrentModelCount(categoryCounts[group.id])}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section id="explore-available" className="explore-section" aria-labelledby="explore-available-heading">
        <div className="explore-section-heading">
          <h3 id="explore-available-heading">Available now</h3>
          {selectedCategory && <p className="explore-section-note">{selectedCategory.label}</p>}
        </div>
        {currentGroups.length > 0 ? (
          currentGroups.map((group) => (
            <ExploreProductGroup
              key={group.id}
              group={group}
              cycleIndex={releaseCycleIndex}
              pathname={location.pathname}
              variant="current"
              showHeading={!categoryId}
            />
          ))
        ) : (
          <p className="explore-empty">No current models in this category yet.</p>
        )}
      </section>

      <section className="explore-section" aria-labelledby="explore-coming-soon-heading">
        <div className="explore-section-heading">
          <h3 id="explore-coming-soon-heading">Coming soon</h3>
          {selectedCategory && <p className="explore-section-note">{selectedCategory.label}</p>}
        </div>
        {comingSoonGroups.length > 0 ? (
          comingSoonGroups.map((group) => (
            <ExploreProductGroup
              key={group.id}
              group={group}
              cycleIndex={releaseCycleIndex}
              pathname={location.pathname}
              variant="coming-soon"
              showHeading={!categoryId}
            />
          ))
        ) : (
          <p className="explore-empty">No upcoming products in this category right now.</p>
        )}
      </section>

      <section className="explore-section" aria-labelledby="explore-budget-heading">
        <div className="explore-section-heading">
          <h3 id="explore-budget-heading">Shop by budget</h3>
          <p className="explore-section-note">See current models that fit a starting price range.</p>
        </div>
        <div className="explore-budget-controls">
          <div className="explore-pill-row" role="tablist" aria-label="Budget categories">
            <BudgetCategoryButton label="All" selected={!budgetCategoryId} onClick={() => setBudgetCategoryId(null)} />
            {categories.map((group) => (
              <BudgetCategoryButton
                key={group.id}
                label={group.label}
                iconProductLine={group.iconProductLine}
                selected={budgetCategoryId === group.id}
                onClick={() => setBudgetCategoryId(group.id)}
              />
            ))}
          </div>
          <div className="explore-pill-row" role="tablist" aria-label="Price ranges">
            {BUDGET_TIERS.map((tier) => (
              <button
                key={tier.id}
                type="button"
                role="tab"
                aria-selected={budgetTierId === tier.id}
                className={`explore-pill${budgetTierId === tier.id ? " is-selected" : ""}`}
                onClick={() => setBudgetTierId(tier.id)}
              >
                {tier.label}
              </button>
            ))}
          </div>
        </div>
        {budgetProducts.length > 0 ? (
          <ul className="explore-product-grid">
            {budgetProducts.map((product) => (
              <li key={product.sys.id}>
                <ExploreProductCard
                  product={product}
                  cycleIndex={releaseCycleIndex}
                  pathname={location.pathname}
                  variant="current"
                />
              </li>
            ))}
          </ul>
        ) : (
          <p className="explore-empty">No current models match this budget.</p>
        )}
      </section>

      <section className="explore-section" aria-labelledby="explore-links-heading">
        <h3 id="explore-links-heading">Quick links</h3>
        <div className="explore-quick-links">
          <Link className="explore-quick-link" to="/timeline">
            <span className="explore-quick-link-title">Timeline</span>
            <span className="explore-quick-link-copy">See every product by year</span>
          </Link>
          <Link className="explore-quick-link" to={BUYERS_GUIDE_PATH}>
            <span className="explore-quick-link-title">Buyer's Guide</span>
            <span className="explore-quick-link-copy">Should I buy now or wait?</span>
          </Link>
        </div>
      </section>
    </div>
  );
}

function BudgetCategoryButton({ label, iconProductLine, selected, onClick }) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      className={`explore-pill${selected ? " is-selected" : ""}`}
      onClick={onClick}
    >
      {iconProductLine && <ProductLineIcon productLine={iconProductLine} />}
      {label}
    </button>
  );
}

function ExploreProductGroup({ group, cycleIndex, pathname, variant, showHeading }) {
  return (
    <div className="explore-product-group">
      {showHeading && (
        <h4 className="explore-group-title">
          <ProductLineIcon productLine={group.iconProductLine} />
          {group.label}
        </h4>
      )}
      <ul className="explore-product-grid">
        {group.products.map((product) => (
          <li key={product.sys.id}>
            <ExploreProductCard product={product} cycleIndex={cycleIndex} pathname={pathname} variant={variant} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function ExploreProductCard({ product, cycleIndex, pathname, variant }) {
  const name = product.fields.productName;
  const imageUrl = getProductImageUrl(product);
  const href = getProductDetailPath(product.fields.slug, pathname);
  const isComingSoon = variant === "coming-soon";
  const priceLabel = isComingSoon ? "" : formatProductStartingPrice(product);
  const cycle = isComingSoon ? null : getProductReleaseCycle(product, cycleIndex);
  const availabilityBadge = isComingSoon ? null : getProductStatusBadge(product, cycle);
  const availabilityPills = getExploreCardPills(availabilityBadge);
  const statusLabel = isComingSoon ? getProductStatusLabel(product.fields.status) : "";
  const windowLabel = isComingSoon ? formatProductHeroDate(product) : "";

  return (
    <Link className="explore-product-card" to={href}>
      {imageUrl ? (
        <img
          className="explore-product-image"
          src={getExploreImageSrc(imageUrl)}
          srcSet={getExploreImageSrcSet(imageUrl)}
          alt=""
          width="180"
          height="120"
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span className="explore-product-image is-empty" aria-hidden="true" />
      )}
      <span className="explore-product-copy">
        <span className="explore-product-name">{name.replace(/-/g, "\u2011")}</span>
        {priceLabel && <span className="explore-product-price">
            <PriceText>{priceLabel}</PriceText>
          </span>}
        {availabilityPills.length > 0 && (
          <ProductAvailabilityPills
            pills={availabilityPills}
            label={availabilityPills.map((pill) => pill.label).join(" · ")}
          />
        )}
        {cycle?.verdictLabel && <span className={`verdict-pill verdict-${cycle.verdict}`}><VerdictIcon verdict={cycle.verdict} />{cycle.verdictLabel}</span>}
        {statusLabel && (
          <span className={`product-status-label ${product.fields.status}-product`}>
            <span className="product-status-dot" />
            {statusLabel}
          </span>
        )}
        {windowLabel && <span className="explore-product-window">{windowLabel}</span>}
      </span>
    </Link>
  );
}
