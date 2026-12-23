import React, { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { buildOutboundDealUrl } from "./affiliates";
import { AMAZON_LABEL, getAmazonCards, trackAmazonClick } from "./amazonLink";
import amazonData from "./data/amazon.json";
import { getProductDetailPath } from "./catalogView";
import {
  DEAL_CONDITIONS,
  DEAL_PRICE_RANGES,
  DEAL_SORTS,
  DEAL_TABS,
  DEALS_HEADING,
  DEALS_INTRO,
  applyDealTabSort,
  buildDealsPath,
  filterDeals,
  formatCompactVerifiedAge,
  formatDealConfiguration,
  formatDealPriceAmount,
  getActiveDealChips,
  getRetailerShortName,
  parseDealSearchParams,
  retailerCommunicatesCondition,
  sortDeals,
} from "./dealsCatalog";
import { loadDealsSnapshot } from "./dealsSnapshot";
import { ExternalLinkIcon } from "./ExternalLinkIcon";
import { getExploreCategoryGroups, getExploreImageSrc, getExploreImageSrcSet } from "./exploreCatalog";
import { getProductImageUrl } from "./productFacts";
import { RetailerIcon } from "./RetailerIcon";
import { buildReleaseCycleIndex } from "./releaseCycle";

function conditionLabel(condition) {
  return DEAL_CONDITIONS.find((item) => item.id === condition)?.label || condition;
}

function trackOutboundClick(deal, isAffiliate) {
  window.gtag?.("event", "deal_outbound_click", {
    deal_id: deal.dealId,
    product_slug: deal.productSlug,
    retailer_id: deal.retailerId,
    condition: deal.condition,
    current_price: deal.currentPrice,
    currency: deal.currency,
    is_affiliate: isAffiliate,
  });
}

export function Deals({ products }) {
  const catalog = products ?? [];
  const location = useLocation();
  const navigate = useNavigate();
  const [snapshot, setSnapshot] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const filters = useMemo(() => parseDealSearchParams(location.search), [location.search]);
  const categories = useMemo(() => getExploreCategoryGroups(), []);
  const productsBySlug = useMemo(
    () => new Map(catalog.map((product) => [product.fields.slug, product])),
    [catalog],
  );
  const cycleIndex = useMemo(() => buildReleaseCycleIndex(catalog), [catalog]);
  const retailers = snapshot?.retailers ?? [];
  const retailerById = useMemo(() => new Map(retailers.map((item) => [item.retailerId, item])), [retailers]);

  useEffect(() => {
    loadDealsSnapshot()
      .then((data) => setSnapshot(data))
      .catch(() => setSnapshot({ deals: [], retailers: [], affiliates: { programs: [] } }));
  }, []);

  const visibleDeals = useMemo(() => {
    const tabFilters = applyDealTabSort(filters);
    const filtered = filterDeals(snapshot?.deals ?? [], tabFilters, { productsBySlug, cycleIndex });
    return sortDeals(filtered, tabFilters.sort, { productsBySlug, catalogProducts: catalog });
  }, [catalog, cycleIndex, filters, productsBySlug, snapshot]);

  const amazonCards = snapshot
    ? getAmazonCards({
        productsBySlug,
        affiliates: snapshot.affiliates,
        curated: amazonData.products,
        deals: snapshot.deals,
        filters,
      })
    : [];
  const amazonItems = amazonCards.map(({ product, link }) => (
    <li key={`amazon-link:${product.fields.slug}`}>
      <AmazonCard
        product={product}
        link={link}
        retailer={retailerById.get("amazon-us")}
        pathname={location.pathname}
        search={location.search}
      />
    </li>
  ));
  const chips = getActiveDealChips(filters, retailers).map((chip) => {
    if (chip.type !== "category") {
      return chip;
    }
    const category = categories.find((group) => group.id === chip.label);
    return { ...chip, label: category?.label || chip.label };
  });
  const lastUpdated = snapshot?.generatedAt ? new Date(snapshot.generatedAt) : null;
  const disclosure = snapshot?.affiliates?.disclosure;

  const updateFilters = (next) => {
    const path = location.pathname.startsWith("/deals/product/") ? location.pathname : "/deals";
    navigate(`${path}${buildDealsPath(next, "").replace(/^\?/, "?")}${location.hash}`, { replace: false });
  };

  const setFilter = (key, value) => {
    updateFilters({ ...filters, [key]: value });
  };

  if (!snapshot) {
    return (
      <div className="section deals-page" role="status" aria-live="polite">
        <div className="buy-guide-intro">
          <h2>{DEALS_HEADING}</h2>
          <p>{DEALS_INTRO}</p>
        </div>
        <p className="deals-loading">Loading verified deals…</p>
      </div>
    );
  }

  return (
    <div id="deals" className="section deals-page">
      <div className="deals-header">
        <div className="buy-guide-intro">
          <h2>{DEALS_HEADING}</h2>
          <p>{DEALS_INTRO}</p>
        </div>
        {lastUpdated && (
          <p className="deals-updated">
            Last checked{" "}
            <time dateTime={snapshot.generatedAt} title={format(lastUpdated, "MMMM d, yyyy, h:mm a")}>
              {formatDistanceToNow(lastUpdated, { addSuffix: true })}
            </time>
          </p>
        )}
        {disclosure && <p className="deals-disclosure">{disclosure}</p>}
      </div>

      <div className="deals-tabs" role="tablist" aria-label="Deal views">
        {DEAL_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={filters.tab === tab.id}
            className={`explore-pill${filters.tab === tab.id ? " is-selected" : ""}`}
            onClick={() => setFilter("tab", tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="deals-toolbar">
        <button
          type="button"
          className={`filters-toggle-button${chips.length ? " has-active-filters" : ""}`}
          aria-label={chips.length ? `Filters, ${chips.length} active` : "Filters"}
          aria-expanded={filtersOpen}
          aria-controls="deals-filter-panel"
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <SlidersHorizontal aria-hidden="true" />
          <span className="filters-toggle-label">Filters</span>
          {chips.length > 0 && <span className="filters-toggle-badge">{chips.length}</span>}
        </button>
        <label className="deals-sort">
          <span>Sort</span>
          <select value={filters.sort} onChange={(event) => setFilter("sort", event.target.value)}>
            {DEAL_SORTS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {filtersOpen && (
        <div id="deals-filter-panel" className="deals-filter-panel">
          <fieldset>
            <legend>Product category</legend>
            <div className="explore-pill-row">
              <FilterPill selected={!filters.category} onClick={() => setFilter("category", "")} label="All" />
              {categories.map((group) => (
                <FilterPill
                  key={group.id}
                  selected={filters.category === group.id}
                  onClick={() => setFilter("category", group.id)}
                  label={group.label}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Retailer</legend>
            <div className="explore-pill-row">
              <FilterPill selected={!filters.retailer} onClick={() => setFilter("retailer", "")} label="All" />
              {retailers
                .filter((retailer) => retailer.region === "US")
                .map((retailer) => (
                  <FilterPill
                    key={retailer.retailerId}
                    selected={filters.retailer === retailer.retailerId}
                    onClick={() => setFilter("retailer", retailer.retailerId)}
                    label={retailer.displayName}
                  />
                ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Condition</legend>
            <div className="explore-pill-row">
              <FilterPill selected={!filters.condition} onClick={() => setFilter("condition", "")} label="All" />
              {DEAL_CONDITIONS.map((condition) => (
                <FilterPill
                  key={condition.id}
                  selected={filters.condition === condition.id}
                  onClick={() => setFilter("condition", condition.id)}
                  label={condition.label}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Price range</legend>
            <div className="explore-pill-row">
              {DEAL_PRICE_RANGES.map((range) => (
                <FilterPill
                  key={range.id}
                  selected={filters.priceRange === range.id}
                  onClick={() => setFilter("priceRange", range.id)}
                  label={range.label}
                />
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Region and currency</legend>
            <div className="explore-pill-row">
              <FilterPill selected={filters.region === "US"} onClick={() => setFilter("region", "US")} label="US · USD" />
              <button type="button" className="explore-pill" disabled>
                CA · CAD coming later
              </button>
            </div>
          </fieldset>
        </div>
      )}

      {chips.length > 0 && (
        <div className="active-filter-strip deals-filter-strip" aria-live="polite">
          <div className="active-filter-chips">
            {chips.map((chip) => (
              <button
                key={chip.id}
                type="button"
                className="active-filter-chip"
                onClick={() => setFilter(chip.type, chip.type === "priceRange" ? "any" : chip.type === "region" ? "US" : "")}
                aria-label={`Remove ${chip.label} filter`}
              >
                <span>{chip.label}</span>
                <X aria-hidden="true" />
              </button>
            ))}
          </div>
          <p className="active-filter-count">
            {visibleDeals.length === 1 ? "1 deal" : `${visibleDeals.length} deals`}
          </p>
          <button
            type="button"
            className="active-filter-clear"
            onClick={() =>
              updateFilters({
                ...filters,
                category: "",
                retailer: "",
                condition: "",
                priceRange: "any",
                region: "US",
              })
            }
          >
            Clear all
          </button>
        </div>
      )}

      {(visibleDeals.length > 0 || amazonCards.length === 0) && (
        <p className="deals-result-count" aria-live="polite">
          {visibleDeals.length === 1 ? "1 verified deal" : `${visibleDeals.length} verified deals`}
        </p>
      )}

      {visibleDeals.length === 0 && amazonCards.length === 0 ? (
        <div className="filter-empty-state deals-empty" role="status">
          <p className="filter-empty-state-title">No deals match these filters.</p>
          <p className="filter-empty-state-copy">Try another category, retailer, condition, or price range.</p>
          <button
            type="button"
            className="footer-button filter-empty-state-button"
            onClick={() =>
              updateFilters({
                tab: "all",
                category: "",
                retailer: "",
                condition: "",
                priceRange: "any",
                region: "US",
                sort: "relevance",
              })
            }
          >
            Show all deals
          </button>
        </div>
      ) : visibleDeals.length > 0 ? (
        <ul className="deals-grid">
          {visibleDeals.map((deal) => (
            <li key={deal.dealId}>
              <DealCard
                deal={deal}
                product={productsBySlug.get(deal.productSlug)}
                retailer={retailerById.get(deal.retailerId)}
                affiliates={snapshot.affiliates}
                pathname={location.pathname}
                search={location.search}
              />
            </li>
          ))}
        </ul>
      ) : null}

      {amazonCards.length > 0 && (
        <section className="deals-amazon" aria-labelledby="deals-amazon-heading">
          <h3 id="deals-amazon-heading">Also check on Amazon</h3>
          <p>These are not verified deals. See the current price on Amazon.</p>
          <ul className="deals-grid">{amazonItems}</ul>
        </section>
      )}
    </div>
  );
}

function FilterPill({ selected, onClick, label }) {
  return (
    <button
      type="button"
      className={`explore-pill${selected ? " is-selected" : ""}`}
      aria-pressed={selected}
      onClick={onClick}
    >
      {label}
    </button>
  );
}

export function DealCard({ deal, product, retailer, affiliates, pathname, search }) {
  const name = product?.fields?.productName || deal.configuration?.summary || deal.productSlug;
  const imageUrl = getProductImageUrl(product);
  const outbound = buildOutboundDealUrl(deal.directUrl, { retailerId: deal.retailerId, affiliates });
  const fromAmazon = deal.retailerId === "amazon-us";
  const productPath = `${getProductDetailPath(deal.productSlug, pathname)}${search}`;
  const verified = deal.verifiedAt ? new Date(deal.verifiedAt) : null;
  const retailerName = retailer?.displayName || "the store";
  const retailerShortName = getRetailerShortName(retailer);
  const configuration = formatDealConfiguration(deal.configuration?.summary, name);
  const showCondition = !retailerCommunicatesCondition(retailerName, deal.condition);

  return (
    <article className="deals-card">
      <a
        className="deals-card-image"
        href={outbound.href}
        target="_blank"
        rel={outbound.rel}
        aria-label={`View deal for ${name} at ${retailerName}`}
        onClick={() => trackOutboundClick(deal, outbound.isAffiliate)}
      >
        {imageUrl ? (
          <img
            src={getExploreImageSrc(imageUrl)}
            srcSet={getExploreImageSrcSet(imageUrl)}
            alt=""
            width="220"
            height="150"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="is-empty" aria-hidden="true" />
        )}
      </a>
      <div className="deals-card-copy">
        <h3 className="deals-card-name">{name.replace(/-/g, "\u2011")}</h3>
        {configuration ? <p className="deals-card-config">{configuration}</p> : null}
        <div className="deals-card-bottom">
          <div className="deals-card-price">
            <p className="deals-current-price">
              <span className="deals-current-amount">{formatDealPriceAmount(deal.currentPrice, deal.currency)}</span>
            </p>
            <del className="deals-reference-price">
              <span className="visually-hidden">
                Original price {formatDealPriceAmount(deal.referencePrice, deal.currency)}
              </span>
              <span aria-hidden="true">{formatDealPriceAmount(deal.referencePrice, deal.currency)}</span>
            </del>
            <p className="deals-savings-badge">Save {formatDealPriceAmount(deal.savingsAmount, deal.currency)}</p>
          </div>
          <p className="deals-card-meta">
            <span className="deals-retailer">
              <RetailerIcon retailerId={deal.retailerId} />
              <span>{retailerName}</span>
            </span>
            {showCondition ? <span className="deals-condition-pill">{conditionLabel(deal.condition)}</span> : null}
          </p>
          <div className="deals-card-actions">
            <a
              className="deals-cta"
              href={outbound.href}
              target="_blank"
              rel={outbound.rel}
              onClick={() => trackOutboundClick(deal, outbound.isAffiliate)}
            >
              <span>View deal at {retailerShortName}</span>
              <ExternalLinkIcon />
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
            {fromAmazon && verified && (
              <p className="deals-price-asof">
                Amazon price as of{" "}
                <time dateTime={deal.verifiedAt}>{format(verified, "MMM d, h:mm a O")}</time>.{" "}
                <a className="external-text-link" href="#disclaimers">
                  Price terms
                </a>
              </p>
            )}
            <div className="deals-card-footer">
              <div className="deals-card-links">
                <Link className="deals-secondary-link" to={productPath}>
                  Product details
                </Link>
                <span className="deals-footer-separator" aria-hidden="true" />
                <Link className="deals-secondary-link" to={`/compare?products=${deal.productSlug}`}>
                  Compare
                </Link>
              </div>
              {verified && (
                <p className="deals-verified">
                  <time dateTime={deal.verifiedAt} title={format(verified, "MMMM d, yyyy, h:mm a")}>
                    {formatCompactVerifiedAge(verified)}
                  </time>
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}

function AmazonCard({ product, link, retailer, pathname, search }) {
  const { slug, productName: name } = product.fields;
  const imageUrl = getProductImageUrl(product);
  const linkProps = {
    href: link.href,
    target: "_blank",
    rel: link.rel,
    onClick: () => trackAmazonClick(product, "deals"),
  };

  return (
    <article className="deals-card">
      <a className="deals-card-image" aria-label={`View ${name} on Amazon`} {...linkProps}>
        {imageUrl ? (
          <img
            src={getExploreImageSrc(imageUrl)}
            srcSet={getExploreImageSrcSet(imageUrl)}
            alt=""
            width="220"
            height="150"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <span className="is-empty" aria-hidden="true" />
        )}
      </a>
      <div className="deals-card-copy">
        <h3 className="deals-card-name">{name.replace(/-/g, "\u2011")}</h3>
        <div className="deals-card-bottom">
          <div className="deals-card-price">
            <p className="deals-current-price">
              <span className="deals-price-unlisted">See price on Amazon</span>
            </p>
          </div>
          <p className="deals-card-meta">
            <span className="deals-retailer">
              <RetailerIcon retailerId="amazon-us" />
              <span>{retailer?.displayName || "Amazon"}</span>
            </span>
          </p>
          <div className="deals-card-actions">
            <a className="deals-cta" {...linkProps}>
              <span>{AMAZON_LABEL}</span>
              <ExternalLinkIcon />
              <span className="visually-hidden"> for {name} (opens in a new tab)</span>
            </a>
            <div className="deals-card-footer">
              <div className="deals-card-links">
                <Link className="deals-secondary-link" to={`${getProductDetailPath(slug, pathname)}${search}`}>
                  Product details
                </Link>
                <span className="deals-footer-separator" aria-hidden="true" />
                <Link className="deals-secondary-link" to={`/compare?products=${slug}`}>
                  Compare
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </article>
  );
}
