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
import { ALL_FILTER, filterTimeline, getCatalogProductLines, hasActiveFilters } from "./filterProducts";
import { useProductFilterShortcuts } from "./useProductFilterShortcuts";

export function App() {
  const [productsData, setProductsData] = useState(null);
  const [siteContentData, setSiteContentData] = useState(null);
  const [query, setQuery] = useState("");
  const [productLine, setProductLine] = useState(ALL_FILTER);
  const [status, setStatus] = useState(ALL_FILTER);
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
  const productLines = useMemo(() => getCatalogProductLines(catalogProducts), [catalogProducts]);
  const filters = useMemo(() => ({ query, productLine, status }), [query, productLine, status]);
  const isFiltered = hasActiveFilters(filters);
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

  const focusSearch = useCallback(() => {
    const input = searchInputRef.current;
    if (!input) {
      return;
    }

    input.focus();
    input.select();
    input.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, []);

  const clearFilters = useCallback(() => {
    setQuery("");
    setProductLine(ALL_FILTER);
    setStatus(ALL_FILTER);
  }, []);

  useProductFilterShortcuts({ query, setQuery, searchInputRef, focusSearch });

  const productFiltersValue = useMemo(
    () => ({
      query,
      setQuery,
      productLine,
      setProductLine,
      status,
      setStatus,
      productLines,
      searchInputRef,
      isFiltered,
      resultCount,
      catalogCount,
      visibleProducts,
      clearFilters,
      focusSearch,
    }),
    [
      query,
      productLine,
      status,
      productLines,
      isFiltered,
      resultCount,
      catalogCount,
      visibleProducts,
      clearFilters,
      focusSearch,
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
