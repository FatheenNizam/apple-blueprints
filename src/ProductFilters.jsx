import React, { useContext, useEffect } from "react";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { FILTER_PRESETS, SORT_OPTIONS, STATUS_OPTIONS, getActivePresetId } from "./filterProducts";

export function ProductFilters() {
  const filters = useContext(ProductFiltersContext);

  if (!filters) {
    return null;
  }

  return (
    <>
      <ActiveFilterStrip />
      {filters.isSearchOpen && <SearchOverlay />}
      {filters.isFilterOpen && <FilterPanel />}
    </>
  );
}

export function FilterEmptyState() {
  const filters = useContext(ProductFiltersContext);

  return (
    <div className="section filter-empty-state" role="status">
      <p className="filter-empty-state-title">No products match these filters.</p>
      <p className="filter-empty-state-copy">Try a different search, status, product line, or year.</p>
      <button type="button" className="footer-button filter-empty-state-button" onClick={filters?.clearFilters}>
        Clear filters
      </button>
    </div>
  );
}

function ActiveFilterStrip() {
  const filters = useContext(ProductFiltersContext);

  if (!filters?.isFiltered || filters.isSearchOpen || filters.isFilterOpen) {
    return null;
  }

  const { activeChips, resultCount, catalogCount, removeChip, clearFilters } = filters;

  return (
    <div className="section active-filter-strip" aria-live="polite">
      <div className="active-filter-chips">
        {activeChips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            className="active-filter-chip"
            onClick={() => removeChip(chip)}
            aria-label={`Remove ${chip.label} filter`}
          >
            <span>{chip.label}</span>
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        ))}
      </div>
      <p className="active-filter-count">
        {resultCount === 1 ? "1 product" : `${resultCount} products`}
        {catalogCount > 0 ? ` of ${catalogCount}` : ""}
      </p>
      <button type="button" className="active-filter-clear" onClick={clearFilters}>
        Clear all
      </button>
    </div>
  );
}

function SearchOverlay() {
  const filters = useContext(ProductFiltersContext);
  const { query, setQuery, searchInputRef, closeSearch, resultCount } = filters;

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const input = searchInputRef.current;
    input?.focus();
    input?.select();

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [searchInputRef]);

  return (
    <div className="filter-layer">
      <button type="button" className="filter-backdrop is-search" aria-label="Close search" onClick={closeSearch} />
      <div className="search-overlay" role="dialog" aria-modal="true" aria-labelledby="product-search-heading">
        <div className="search-overlay-header">
          <h2 id="product-search-heading" className="visually-hidden">
            Search products
          </h2>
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
          <button type="button" className="filter-panel-close" onClick={closeSearch} aria-label="Close search">
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
        <p className="search-overlay-hint">
          {query.trim()
            ? resultCount === 1
              ? "1 matching product"
              : `${resultCount} matching products`
            : "Search by name, feature, product line, status, or year"}
        </p>
      </div>
    </div>
  );
}

function FilterPanel() {
  const filters = useContext(ProductFiltersContext);
  const {
    statuses,
    productLines,
    years,
    sortOrder,
    catalogProductLines,
    catalogYears,
    statusCounts,
    productLineCounts,
    yearCounts,
    resultCount,
    toggleStatus,
    toggleProductLine,
    toggleYear,
    setSortOrder,
    applyPreset,
    resetPanelFilters,
    closeFilters,
  } = filters;

  const activePresetId = getActivePresetId({ statuses, productLines, years });

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, []);

  return (
    <div className="filter-layer">
      <button type="button" className="filter-backdrop" aria-label="Close filters" onClick={closeFilters} />
      <div
        id="filter-panel"
        className="filter-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="filter-panel-title"
      >
        <div className="filter-panel-handle" aria-hidden="true"></div>
        <div className="filter-panel-header">
          <h2 id="filter-panel-title">Filters</h2>
          <button type="button" className="filter-panel-close" onClick={closeFilters} aria-label="Close filters">
            <i className="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>

        <div className="filter-panel-body">
          <section className="filter-section" aria-labelledby="filter-presets-label">
            <h3 id="filter-presets-label">Quick views</h3>
            <div className="filter-pills is-wrapping">
              {FILTER_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  className={`filter-pill ${activePresetId === preset.id ? "is-selected" : ""}`}
                  aria-pressed={activePresetId === preset.id}
                  title={preset.description}
                  onClick={() => applyPreset(preset.id)}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </section>

          <section className="filter-section" aria-labelledby="filter-status-label">
            <h3 id="filter-status-label">Status</h3>
            <div className="filter-pills is-wrapping" role="group" aria-labelledby="filter-status-label">
              {STATUS_OPTIONS.map((option) => {
                const isSelected = statuses.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`filter-pill ${option.id}-product ${isSelected ? "is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleStatus(option.id)}
                  >
                    {option.label}
                    <span className="filter-pill-count">{statusCounts[option.id] ?? 0}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="filter-section" aria-labelledby="filter-line-label">
            <h3 id="filter-line-label">Product line</h3>
            <div className="filter-pills is-wrapping" role="group" aria-labelledby="filter-line-label">
              {catalogProductLines.map((line) => {
                const isSelected = productLines.includes(line);
                return (
                  <button
                    key={line}
                    type="button"
                    className={`filter-pill ${isSelected ? "is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleProductLine(line)}
                  >
                    {line}
                    <span className="filter-pill-count">{productLineCounts[line] ?? 0}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="filter-section" aria-labelledby="filter-year-label">
            <h3 id="filter-year-label">Year</h3>
            <div className="filter-pills is-wrapping" role="group" aria-labelledby="filter-year-label">
              {catalogYears.map((year) => {
                const isSelected = years.includes(year);
                return (
                  <button
                    key={year}
                    type="button"
                    className={`filter-pill ${isSelected ? "is-selected" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => toggleYear(year)}
                  >
                    {year}
                    <span className="filter-pill-count">{yearCounts[year] ?? 0}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="filter-section" aria-labelledby="filter-sort-label">
            <h3 id="filter-sort-label">Sort</h3>
            <div className="filter-pills is-wrapping" role="group" aria-labelledby="filter-sort-label">
              {SORT_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`filter-pill ${sortOrder === option.id ? "is-selected" : ""}`}
                  aria-pressed={sortOrder === option.id}
                  onClick={() => setSortOrder(option.id)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </section>
        </div>

        <div className="filter-panel-footer">
          <button type="button" className="filter-reset-button" onClick={resetPanelFilters}>
            Reset
          </button>
          <button type="button" className="filter-apply-button" onClick={closeFilters}>
            {resultCount === 1 ? "Show 1 product" : `Show ${resultCount} products`}
          </button>
        </div>
      </div>
    </div>
  );
}
