import React, { Suspense, useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
import { getCatalogViewFromPath, getLegacyBuyGuideRedirect, getLegacyProductRedirect } from "./catalogView";
import { applyRouteSeo, getProductSlugFromPath, getRouteSeo, isKnownAppPath } from "./seo";
import { CatalogSkeleton } from "./CatalogSkeleton";
import { NotFound } from "./NotFound";
import { Privacy } from "./Privacy";
import { YearCard } from "./YearCard";
import { YearJumpBar } from "./YearJumpBar";
import { getVisibleTimelineYears } from "./timelineYearJump";
import { ProductsDataContext } from "./ProductsDataContext";
import { transformProductsData } from "./transformProductsData";
import { fetchProductsData } from "./fetchProductsData";
import { fetchSiteContentData } from "./fetchSiteContentData";
import { Footer } from "./Footer";
import { Navbar } from "./Navbar";
import { SiteContentContext } from "./SiteContentContext";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { ActiveFilterStrip, FilterEmptyState, ProductFilters, SearchFilterToolbar } from "./ProductFilters";
import {
  DEFAULT_SORT,
  FILTER_PRESETS,
  arraysEqual,
  createDefaultFilters,
  filterTimeline,
  getActiveFilterChips,
  getActiveFilterCount,
  getCatalogProductLines,
  getCatalogYears,
  hasActiveFilters,
  toggleFilterValue,
} from "./filterProducts";
import { getCatalogProductLineGroups, selectProductSubLine, toggleMainProductLine } from "./productLineHierarchy";
import { useProductFilterShortcuts } from "./useProductFilterShortcuts";
import { CatalogContext } from "./CatalogContext";
import { BuyGuide } from "./BuyGuide";
import { Compare, News } from "./lazyPages";
import { Deals } from "./Deals";
import { Explore } from "./Explore";
import { Home } from "./Home";
import { HowWeDecide } from "./HowWeDecide";
import { HeroChat, useJokeBesideHeading } from "./HeroChat";
import { filterBuyGuideGroups, getBuyGuideGroups, getBuyGuideResultCount } from "./releaseCycle";
import { useScrollRestoration } from "./useScrollRestoration";
import { PageLocationContext } from "./PageLocationContext";
import { siteUpdatedAt } from "./freshness";

export function App() {
  // Set when the page came with its content already written (see index.jsx), so the first drawing has it too.
  const [productsData, setProductsData] = useState(() => globalThis.__initialSnapshot?.products ?? null);
  const [siteContentData, setSiteContentData] = useState(() => globalThis.__initialSnapshot?.siteContent ?? null);
  const [filters, setFilters] = useState(createDefaultFilters);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const productSlug = getProductSlugFromPath(location.pathname);
  // Remember the last page that was not a product, so the pop-up can sit on top of it and close back to it.
  const openedFromRef = useRef(null);
  if (!productSlug) {
    openedFromRef.current = location;
  }
  const openedFrom = productSlug ? openedFromRef.current : null;
  const pageLocation = openedFrom ?? location;
  const catalogView = getCatalogViewFromPath(pageLocation.pathname);
  const isCatalogLoading = productsData === null;
  const searchInputRef = useRef(null);
  useScrollRestoration(pageLocation);
  const jokeBesideHeading = useJokeBesideHeading();

  const { productsByYear, unknownProducts } = useMemo(
    () => (productsData ? transformProductsData(productsData) : {}),
    [productsData],
  );

  useEffect(() => {
    fetchProductsData()
      .then((data) => setProductsData(data))
      .catch(() => setProductsData({ items: [] }));
    fetchSiteContentData()
      .then((data) => setSiteContentData(data))
      .catch(() => setSiteContentData(null));
  }, []);

  useEffect(() => {
    // Old timeline links such as /#2024 now belong on /timeline.
    if (location.pathname === "/" && /^#timeline-year-/.test(location.hash)) {
      navigate(`/timeline${location.hash}`, { replace: true });
    }
  }, [location.pathname, location.hash, navigate]);

  useEffect(() => {
    const redirectPath = getLegacyBuyGuideRedirect(location.search) || getLegacyProductRedirect(location.pathname);
    if (redirectPath) {
      navigate(redirectPath, { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  const catalogProducts = productsData?.items ?? [];
  const activeProduct = catalogProducts.find((item) => item.fields.slug === productSlug);
  const activeProductName = activeProduct?.fields.productName;
  const isUnknownProduct = Boolean(productSlug) && !isCatalogLoading && !activeProduct;
  const isNotFound = !isKnownAppPath(location.pathname) || isUnknownProduct;

  useEffect(() => {
    applyRouteSeo(
      getRouteSeo({
        pathname: location.pathname,
        product: activeProduct,
        productName: activeProductName,
        productMissing: isUnknownProduct,
      }),
    );
  }, [location.pathname, activeProduct, activeProductName, isUnknownProduct]);

  const catalogProductLines = useMemo(() => getCatalogProductLines(catalogProducts), [catalogProducts]);
  const catalogProductLineGroups = useMemo(
    () => getCatalogProductLineGroups(catalogProductLines),
    [catalogProductLines],
  );
  const catalogYears = useMemo(() => getCatalogYears(catalogProducts), [catalogProducts]);
  const isFiltered = hasActiveFilters(filters);
  const activeFilterCount = getActiveFilterCount(filters, catalogProductLines);
  const activeChips = useMemo(() => getActiveFilterChips(filters, catalogProductLines), [filters, catalogProductLines]);
  const { filteredYears, filteredUnknownProducts, resultCount } = useMemo(
    () => filterTimeline(productsByYear, unknownProducts, filters),
    [productsByYear, unknownProducts, filters],
  );

  const unknownMonths = useMemo(() => [{ products: filteredUnknownProducts }], [filteredUnknownProducts]);
  const visibleTimelineYears = useMemo(
    () => getVisibleTimelineYears(filteredYears, filteredUnknownProducts),
    [filteredYears, filteredUnknownProducts],
  );
  const visibleProducts = useMemo(
    () => [
      ...filteredYears.flatMap((year) => year.months.flatMap((month) => month.products)),
      ...filteredUnknownProducts,
    ],
    [filteredYears, filteredUnknownProducts],
  );
  const catalogCount = catalogProducts.length;
  const buyGuideGroups = useMemo(() => getBuyGuideGroups(catalogProducts), [catalogProducts]);
  const filteredBuyGuideGroups = useMemo(
    () => filterBuyGuideGroups(buyGuideGroups, filters, catalogProducts),
    [buyGuideGroups, filters, catalogProducts],
  );
  const buyGuideResultCount = getBuyGuideResultCount(filteredBuyGuideGroups);
  const visibleResultCount = catalogView === "buy-guide" ? buyGuideResultCount : resultCount;
  const showEmptyState =
    Boolean(productsByYear) &&
    isFiltered &&
    (catalogView === "buy-guide" ? buyGuideResultCount === 0 : resultCount === 0);

  const setQuery = useCallback((query) => {
    setFilters((current) => ({ ...current, query }));
  }, []);

  const focusSearch = useCallback(() => {
    setIsFilterOpen(false);
    const input = searchInputRef.current;
    if (!input) {
      return;
    }

    input.focus();
    input.select();
    input.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  const openFilters = useCallback(() => {
    setIsFilterOpen(true);
  }, []);

  const closeFilters = useCallback(() => {
    setIsFilterOpen(false);
  }, []);

  const toggleStatus = useCallback((status) => {
    setFilters((current) => ({ ...current, statuses: toggleFilterValue(current.statuses, status) }));
  }, []);

  const toggleAvailability = useCallback((availability) => {
    setFilters((current) => ({
      ...current,
      availabilities: toggleFilterValue(current.availabilities ?? [], availability),
    }));
  }, []);

  const toggleProductLine = useCallback(
    (productLine) => {
      const group = catalogProductLineGroups.find((item) => item.subLines.includes(productLine));
      setFilters((current) => ({
        ...current,
        productLines: group
          ? selectProductSubLine(group, productLine, current.productLines)
          : toggleFilterValue(current.productLines, productLine),
      }));
    },
    [catalogProductLineGroups],
  );

  const toggleMainLine = useCallback(
    (groupId) => {
      const group = catalogProductLineGroups.find((item) => item.id === groupId);
      if (!group) {
        return;
      }

      setFilters((current) => ({
        ...current,
        productLines: toggleMainProductLine(group, current.productLines),
      }));
    },
    [catalogProductLineGroups],
  );

  const selectProductLineGroup = useCallback(
    (groupId) => {
      if (!groupId) {
        setFilters((current) => ({ ...current, productLines: [] }));
        return;
      }

      const group = catalogProductLineGroups.find((item) => item.id === groupId);
      if (!group) {
        return;
      }

      setFilters((current) => {
        const alreadyOnlyThisGroup =
          group.subLines.length > 0 &&
          current.productLines.length === group.subLines.length &&
          group.subLines.every((line) => current.productLines.includes(line));

        return {
          ...current,
          productLines: alreadyOnlyThisGroup ? [] : [...group.subLines],
        };
      });
    },
    [catalogProductLineGroups],
  );

  const toggleYear = useCallback((year) => {
    setFilters((current) => ({ ...current, years: toggleFilterValue(current.years, year) }));
  }, []);

  const setSortOrder = useCallback((sortOrder) => {
    setFilters((current) => ({ ...current, sortOrder }));
  }, []);

  const applyPreset = useCallback((presetId) => {
    const preset = FILTER_PRESETS.find((item) => item.id === presetId);
    if (!preset) {
      return;
    }

    setFilters((current) => {
      const isActive =
        arraysEqual(current.statuses, preset.filters.statuses) &&
        current.productLines.length === 0 &&
        arraysEqual(current.years, preset.filters.years) &&
        (current.availabilities ?? []).length === 0;

      if (isActive) {
        return {
          ...current,
          statuses: [],
          availabilities: [],
          productLines: [],
          years: [],
        };
      }

      return {
        ...current,
        ...preset.filters,
        availabilities: [],
      };
    });
  }, []);

  const resetPanelFilters = useCallback(() => {
    setFilters((current) => ({
      ...current,
      statuses: [],
      availabilities: [],
      productLines: [],
      years: [],
      sortOrder: DEFAULT_SORT,
    }));
  }, []);

  const clearFilters = useCallback(() => {
    setFilters(createDefaultFilters());
  }, []);

  const removeChip = useCallback((chip) => {
    setFilters((current) => {
      if (chip.type === "query") {
        return { ...current, query: "" };
      }

      if (chip.type === "sortOrder") {
        return { ...current, sortOrder: DEFAULT_SORT };
      }

      if (chip.type === "productLineGroup") {
        return {
          ...current,
          productLines: current.productLines.filter((line) => !chip.values.includes(line)),
        };
      }

      return {
        ...current,
        [chip.type]: current[chip.type].filter((value) => value !== chip.value),
      };
    });
  }, []);

  useProductFilterShortcuts({
    query: filters.query,
    setQuery,
    isFilterOpen,
    searchInputRef,
    focusSearch,
    closeFilters,
  });

  const productFiltersValue = useMemo(
    () => ({
      ...filters,
      setQuery,
      catalogProductLines,
      catalogProductLineGroups,
      catalogYears,
      searchInputRef,
      isFilterOpen,
      isFiltered,
      activeFilterCount,
      activeChips,
      resultCount: visibleResultCount,
      catalogCount,
      catalogView,
      visibleProducts,
      focusSearch,
      openFilters,
      closeFilters,
      toggleStatus,
      toggleAvailability,
      toggleProductLine,
      toggleMainLine,
      selectProductLineGroup,
      toggleYear,
      setSortOrder,
      applyPreset,
      resetPanelFilters,
      clearFilters,
      removeChip,
    }),
    [
      filters,
      setQuery,
      catalogProductLines,
      catalogProductLineGroups,
      catalogYears,
      isFilterOpen,
      isFiltered,
      activeFilterCount,
      activeChips,
      visibleResultCount,
      catalogCount,
      catalogView,
      visibleProducts,
      focusSearch,
      openFilters,
      closeFilters,
      toggleStatus,
      toggleAvailability,
      toggleProductLine,
      toggleMainLine,
      selectProductLineGroup,
      toggleYear,
      setSortOrder,
      applyPreset,
      resetPanelFilters,
      clearFilters,
      removeChip,
    ],
  );

  return (
    <PageLocationContext.Provider value={openedFrom}>
    <ProductsDataContext.Provider value={productsByYear}>
      <CatalogContext.Provider value={catalogProducts}>
        <SiteContentContext.Provider value={siteContentData}>
          <ProductFiltersContext.Provider value={productFiltersValue}>
            <div className="app">
              <a className="skip-link" href="#main-content">
                Skip to main content
              </a>
              <header id="top">
                <Navbar />
              </header>
              <main id="main-content" tabIndex={-1}>
                {isNotFound ? (
                  <NotFound />
                ) : pageLocation.pathname.replace(/\/$/, "") === "/privacy" ? (
                  <Privacy />
                ) : pageLocation.pathname.replace(/\/$/, "") === "/how-we-decide" ? (
                  <HowWeDecide />
                ) : /^\/news(\/|$)/.test(pageLocation.pathname) ? (
                  <Suspense fallback={<div className="section news-page" />}>
                    <News path={pageLocation.pathname.replace(/\/$/, "")} />
                  </Suspense>
                ) : (
                  <>
                    {catalogView !== "home" && catalogView !== "explore" && catalogView !== "compare" && catalogView !== "deals" && (
                      <ProductFilters />
                    )}
                    {catalogView === "home" ? (
                      <Home products={catalogProducts} groups={buyGuideGroups} isLoading={isCatalogLoading} />
                    ) : isCatalogLoading ? (
                      <CatalogSkeleton view={catalogView} />
                    ) : catalogView === "buy-guide" ? (
                      <BuyGuide groups={filteredBuyGuideGroups} categoryGroups={buyGuideGroups} />
                    ) : catalogView === "explore" ? (
                      <Explore products={catalogProducts} />
                    ) : catalogView === "compare" ? (
                      <Suspense fallback={<CatalogSkeleton view={catalogView} />}>
                        <Compare products={catalogProducts} />
                      </Suspense>
                    ) : catalogView === "deals" ? (
                      <Deals products={catalogProducts} />
                    ) : (
                      <div id="product-timeline" className="section timeline-page">
                        <div className="buy-guide-header">
                          <div className="buy-guide-intro">
                            <h2>Timeline</h2>
                            <p>Track rumored, announced, and released Apple products by year.</p>
                          </div>
                          <SearchFilterToolbar />
                          <ActiveFilterStrip />
                        </div>
                        {showEmptyState ? (
                          <FilterEmptyState />
                        ) : (
                          <>
                            <YearJumpBar years={visibleTimelineYears} />
                            <div className="section year-list">
                              {filteredYears.map(({ yearName, months }) => (
                                <YearCard key={yearName} year={yearName} months={months} />
                              ))}
                              {filteredUnknownProducts.length > 0 && (
                                <YearCard key="unknown" year="unknown" months={unknownMonths} />
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </>
                )}
              </main>
              <Footer lastUpdated={siteUpdatedAt} />
              {/* On small screens the homepage joke hides below the footer, as a find for people who scroll that far. */}
              {catalogView === "home" && !isNotFound && !jokeBesideHeading && (
                <aside className="home-joke section" aria-label="Just for fun">
                  <HeroChat />
                </aside>
              )}
              {!isNotFound && (
                <Suspense fallback={null}>
                  <Outlet />
                </Suspense>
              )}
            </div>
          </ProductFiltersContext.Provider>
        </SiteContentContext.Provider>
      </CatalogContext.Provider>
    </ProductsDataContext.Provider>
    </PageLocationContext.Provider>
  );
}
