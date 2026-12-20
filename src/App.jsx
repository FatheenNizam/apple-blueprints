import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { Outlet } from "react-router-dom";
import { YearCard } from "./YearCard";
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
  getFacetCounts,
  hasActiveFilters,
  toggleFilterValue,
} from "./filterProducts";
import { useProductFilterShortcuts } from "./useProductFilterShortcuts";

export function App() {
  const [productsData, setProductsData] = useState(null);
  const [siteContentData, setSiteContentData] = useState(null);
  const [filters, setFilters] = useState(createDefaultFilters);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const searchInputRef = useRef(null);

  const { productsByYear, unknownProducts, lastUpdated } = useMemo(
    () => (productsData ? transformProductsData(productsData) : {}),
    [productsData],
  );

  useEffect(() => {
    fetchProductsData().then((data) => setProductsData(data));
    fetchSiteContentData().then((data) => setSiteContentData(data));
  }, []);

  const catalogProducts = productsData?.items ?? [];
  const catalogProductLines = useMemo(() => getCatalogProductLines(catalogProducts), [catalogProducts]);
  const catalogYears = useMemo(() => getCatalogYears(catalogProducts), [catalogProducts]);
  const isFiltered = hasActiveFilters(filters);
  const activeFilterCount = getActiveFilterCount(filters);
  const activeChips = useMemo(() => getActiveFilterChips(filters), [filters]);
  const { filteredYears, filteredUnknownProducts, resultCount } = useMemo(
    () => filterTimeline(productsByYear, unknownProducts, filters),
    [productsByYear, unknownProducts, filters],
  );

  const unknownMonths = useMemo(() => [{ products: filteredUnknownProducts }], [filteredUnknownProducts]);
  const visibleProducts = useMemo(
    () => [
      ...filteredYears.flatMap((year) => year.months.flatMap((month) => month.products)),
      ...filteredUnknownProducts,
    ],
    [filteredYears, filteredUnknownProducts],
  );
  const catalogCount = catalogProducts.length;
  const showEmptyState = Boolean(productsByYear) && isFiltered && resultCount === 0;

  const statusCounts = useMemo(() => getFacetCounts(catalogProducts, filters, "statuses"), [catalogProducts, filters]);
  const productLineCounts = useMemo(
    () => getFacetCounts(catalogProducts, filters, "productLines"),
    [catalogProducts, filters],
  );
  const yearCounts = useMemo(() => getFacetCounts(catalogProducts, filters, "years"), [catalogProducts, filters]);

  const setQuery = useCallback((query) => {
    setFilters((current) => ({ ...current, query }));
  }, []);

  const openSearch = useCallback(() => {
    setIsFilterOpen(false);
    setIsSearchOpen(true);
  }, []);

  const closeSearch = useCallback(() => {
    setIsSearchOpen(false);
  }, []);

  const openFilters = useCallback(() => {
    setIsSearchOpen(false);
    setIsFilterOpen(true);
  }, []);

  const closeFilters = useCallback(() => {
    setIsFilterOpen(false);
  }, []);

  const toggleStatus = useCallback((status) => {
    setFilters((current) => ({ ...current, statuses: toggleFilterValue(current.statuses, status) }));
  }, []);

  const toggleProductLine = useCallback((productLine) => {
    setFilters((current) => ({ ...current, productLines: toggleFilterValue(current.productLines, productLine) }));
  }, []);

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

      return {
        ...current,
        [chip.type]: current[chip.type].filter((value) => value !== chip.value),
      };
    });
  }, []);

  useProductFilterShortcuts({
    query: filters.query,
    setQuery,
    isSearchOpen,
    isFilterOpen,
    openSearch,
    closeSearch,
    closeFilters,
  });

  const productFiltersValue = useMemo(
    () => ({
      ...filters,
      setQuery,
      catalogProductLines,
      catalogYears,
      statusCounts,
      productLineCounts,
      yearCounts,
      searchInputRef,
      isSearchOpen,
      isFilterOpen,
      isFiltered,
      activeFilterCount,
      activeChips,
      resultCount,
      catalogCount,
      visibleProducts,
      openSearch,
      closeSearch,
      openFilters,
      closeFilters,
      toggleStatus,
      toggleProductLine,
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
      catalogYears,
      statusCounts,
      productLineCounts,
      yearCounts,
      isSearchOpen,
      isFilterOpen,
      isFiltered,
      activeFilterCount,
      activeChips,
      resultCount,
      catalogCount,
      visibleProducts,
      openSearch,
      closeSearch,
      openFilters,
      closeFilters,
      toggleStatus,
      toggleProductLine,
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
      <SiteContentContext.Provider value={siteContentData}>
        <ProductFiltersContext.Provider value={productFiltersValue}>
          <div className="app">
            <Navbar />
            <ProductFilters />
            <div id="product-timeline">
              {showEmptyState ? (
                <FilterEmptyState />
              ) : (
                <div className="section year-list">
                  {filteredYears.map(({ yearName, months }) => (
                    <YearCard key={yearName} year={yearName} months={months} />
                  ))}
                  {filteredUnknownProducts.length > 0 && (
                    <YearCard key="unknown" year="unknown" months={unknownMonths} />
                  )}
                </div>
              )}
            </div>
            <Footer lastUpdated={lastUpdated} />
            <Outlet />
          </div>
        </ProductFiltersContext.Provider>
      </SiteContentContext.Provider>
    </ProductsDataContext.Provider>
  );
}
