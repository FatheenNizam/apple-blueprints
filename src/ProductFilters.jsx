import React, { useContext } from "react";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { ALL_FILTER, STATUS_FILTERS } from "./filterProducts";

export function ProductFilters() {
  const filters = useContext(ProductFiltersContext);

  if (!filters) {
    return null;
  }

  const {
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
    clearFilters,
  } = filters;

  return (
    <div className="section product-filters">
      <div className="product-search">
        <label className="visually-hidden" htmlFor="product-search-input">
          Search products
        </label>
        <i className="fa-solid fa-magnifying-glass product-search-icon" aria-hidden="true"></i>
        <input
          ref={searchInputRef}
          id="product-search-input"
          className="product-search-input"
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search products"
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          aria-label="Search products"
          aria-controls="product-timeline"
          aria-keyshortcuts="Meta+K Control+K /"
        />
        {query ? (
          <button
            type="button"
            className="product-search-clear"
            onClick={() => {
              setQuery("");
              searchInputRef.current?.focus();
            }}
            aria-label="Clear search"
          >
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        ) : (
          <kbd className="product-search-shortcut" aria-hidden="true">
            ⌘K
          </kbd>
        )}
      </div>

      <FilterPillRow
        label="Product line"
        labelledBy="product-line-filter-label"
        options={[{ id: ALL_FILTER, label: "All" }, ...productLines.map((line) => ({ id: line, label: line }))]}
        selectedId={productLine}
        onSelect={setProductLine}
      />

      <FilterPillRow
        label="Status"
        labelledBy="status-filter-label"
        options={STATUS_FILTERS}
        selectedId={status}
        onSelect={setStatus}
        getOptionClassName={(option) => (option.id === ALL_FILTER ? "" : `${option.id}-product`)}
        wrap
      />

      {isFiltered && catalogCount > 0 && resultCount > 0 && (
        <p className="filter-results-count" aria-live="polite">
          {resultCount === 1 ? "1 product" : `${resultCount} products`}
        </p>
      )}
    </div>
  );
}

export function FilterEmptyState() {
  const filters = useContext(ProductFiltersContext);

  return (
    <div className="section filter-empty-state" role="status">
      <p className="filter-empty-state-title">No products match these filters.</p>
      <p className="filter-empty-state-copy">Try a different search, product line, or status.</p>
      <button type="button" className="footer-button filter-empty-state-button" onClick={filters?.clearFilters}>
        Clear filters
      </button>
    </div>
  );
}

function FilterPillRow({ label, labelledBy, options, selectedId, onSelect, getOptionClassName, wrap = false }) {
  return (
    <div className="filter-pill-group">
      <p className="filter-pill-label" id={labelledBy}>
        {label}
      </p>
      <div className={`filter-pills ${wrap ? "is-wrapping" : ""}`.trim()} role="group" aria-labelledby={labelledBy}>
        {options.map((option) => {
          const isSelected = selectedId === option.id;
          const extraClassName = getOptionClassName?.(option) ?? "";

          return (
            <button
              key={option.id}
              type="button"
              className={`filter-pill ${extraClassName} ${isSelected ? "is-selected" : ""}`.trim()}
              aria-pressed={isSelected}
              onClick={() => onSelect(option.id)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
