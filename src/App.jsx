import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Outlet, useLocation, useNavigate } from "react-router-dom";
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
import { ProductFilters, FilterEmptyState } from "./ProductFilters";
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
import { CatalogViewToggle } from "./CatalogViewToggle";
import { BuyGuide } from "./BuyGuide";
import { filterBuyGuideGroups, getBuyGuideGroups, getBuyGuideResultCount } from "./releaseCycle";
import { CompareContext } from "./CompareContext";
import { CompareModal } from "./CompareModal";
import { clearCompareSearch, normalizeCompareSelection, readCompareState, writeCompareSearch } from "./compareState";

export function App() {
  const [productsData, setProductsData] = useState(null);
  const [siteContentData, setSiteContentData] = useState(null);
  const [filters, setFilters] = useState(createDefaultFilters);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [catalogView, setCatalogView] = useState("timeline");
  const searchInputRef = useRef(null);
  const location = useLocation();
  const navigate = useNavigate();
  const rawCompareState = useMemo(() => readCompareState(location.search), [location.search]);

  const { productsByYear, unknownProducts, lastUpdated } = useMemo(
    () => (productsData ? transformProductsData(productsData) : {}),
    [productsData],
  );

  useEffect(() => {
    fetchProductsData().then((data) => setProductsData(data));
    fetchSiteContentData().then((data) => setSiteContentData(data));
  }, []);

  const catalogProducts = productsData?.items ?? [];
  const compareState = useMemo(() => {
    if (!rawCompareState) {
      return null;
    }
    if (catalogProducts.length === 0) {
      return rawCompareState;
    }
    return normalizeCompareSelection(catalogProducts, rawCompareState.leftSlug, rawCompareState.rightSlug);
  }, [catalogProducts, rawCompareState]);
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
        arraysEqual(current.years, preset.filters.years);

      if (isActive) {
        return {
          ...current,
          statuses: [],
          productLines: [],
          years: [],
        };
      }

      return {
        ...current,
        ...preset.filters,
      };
    });
  }, []);

  const resetPanelFilters = useCallback(() => {
    setFilters((current) => ({
      ...current,
      statuses: [],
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

  const openCompare = useCallback(
    ({ leftSlug, rightSlug } = {}) => {
      navigate({
        pathname: location.pathname,
        search: writeCompareSearch(location.search, leftSlug, rightSlug),
      });
    },
    [location.pathname, location.search, navigate],
  );

  useEffect(() => {
    if (!rawCompareState || catalogProducts.length === 0) {
      return;
    }

    if (!compareState) {
      navigate(
        {
          pathname: location.pathname,
          search: clearCompareSearch(location.search),
        },
        { replace: true },
      );
      return;
    }

    if (
      compareState.leftSlug !== rawCompareState.leftSlug ||
      compareState.rightSlug !== (rawCompareState.rightSlug ?? null)
    ) {
      navigate(
        {
          pathname: location.pathname,
          search: writeCompareSearch(location.search, compareState.leftSlug, compareState.rightSlug),
        },
        { replace: true },
      );
    }
  }, [catalogProducts.length, compareState, location.pathname, location.search, navigate, rawCompareState]);

  const closeCompare = useCallback(() => {
    navigate(
      {
        pathname: location.pathname,
        search: clearCompareSearch(location.search),
      },
      { replace: true },
    );
  }, [location.pathname, location.search, navigate]);

  const setCompareProduct = useCallback(
    (side, slug) => {
      const nextLeft = side === "left" ? slug : compareState?.leftSlug;
      const nextRight = side === "right" ? slug : compareState?.rightSlug;
      navigate(
        {
          pathname: location.pathname,
          search: writeCompareSearch(location.search, nextLeft, nextRight),
        },
        { replace: true },
      );
    },
    [compareState, location.pathname, location.search, navigate],
  );

  const swapCompareProducts = useCallback(() => {
    navigate(
      {
        pathname: location.pathname,
        search: writeCompareSearch(location.search, compareState?.rightSlug, compareState?.leftSlug),
      },
      { replace: true },
    );
  }, [compareState, location.pathname, location.search, navigate]);

  const compareContextValue = useMemo(
    () => ({
      isOpen: Boolean(compareState),
      leftSlug: compareState?.leftSlug ?? null,
      rightSlug: compareState?.rightSlug ?? null,
      openCompare,
      closeCompare,
      setCompareProduct,
      swapCompareProducts,
    }),
    [compareState, openCompare, closeCompare, setCompareProduct, swapCompareProducts],
  );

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
    <ProductsDataContext.Provider value={productsByYear}>
      <CatalogContext.Provider value={catalogProducts}>
        <SiteContentContext.Provider value={siteContentData}>
          <ProductFiltersContext.Provider value={productFiltersValue}>
            <CompareContext.Provider value={compareContextValue}>
            <div className="app">
              <a className="skip-link" href="#main-content">
                Skip to main content
              </a>
              <header>
                <Navbar />
              </header>
              <main id="main-content" tabIndex={-1}>
                <CatalogViewToggle view={catalogView} onChange={setCatalogView} />
                <ProductFilters />
                {catalogView === "buy-guide" ? (
                  <BuyGuide groups={filteredBuyGuideGroups} categoryGroups={buyGuideGroups} />
                ) : (
                  <div id="product-timeline" role="tabpanel" aria-labelledby="catalog-view-timeline">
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
              </main>
              <Footer lastUpdated={lastUpdated} />
              <Outlet />
              {compareContextValue.isOpen && <CompareModal />}
            </div>
            </CompareContext.Provider>
          </ProductFiltersContext.Provider>
        </SiteContentContext.Provider>
      </CatalogContext.Provider>
    </ProductsDataContext.Provider>
  );
}
