import React, { useContext, useEffect, useRef } from "react";
import FocusTrap from "focus-trap-react";
import { ProductFiltersContext } from "./ProductFiltersContext";
import {
  AVAILABILITY_OPTIONS,
  FILTER_PRESETS,
  SORT_OPTIONS,
  STATUS_OPTIONS,
  getActivePresetId,
} from "./filterProducts";
import { ProductLineIcon } from "./ProductLineIcon";
import { isMainProductLinePartial, isMainProductLineSelected } from "./productLineHierarchy";

export function ProductFilters() {
  const filters = useContext(ProductFiltersContext);

  if (!filters) {
    return null;
  }

  return (
    <>
      {filters.catalogView !== "buy-guide" && (
        <>
          <SearchFilterToolbar />
          <ActiveFilterStrip />
        </>
      )}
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

export function SearchFilterToolbar() {
  const filters = useContext(ProductFiltersContext);
  const { query, setQuery, searchInputRef, activeFilterCount, isFilterOpen, openFilters, catalogView } = filters;
  const isBuyGuide = catalogView === "buy-guide";
  const searchPlaceholder = isBuyGuide ? "What do you want to buy?" : "Search products";

  return (
    <div className={`section search-filter-toolbar ${isBuyGuide ? "is-buy-guide" : ""}`}>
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
          placeholder={searchPlaceholder}
          autoComplete="off"
          autoCorrect="off"
          spellCheck="false"
          aria-label={searchPlaceholder}
          aria-controls={filters.catalogView === "buy-guide" ? "buy-guide" : "product-timeline"}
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
      <button
        type="button"
        className={`filters-toggle-button ${activeFilterCount > 0 ? "has-active-filters" : ""}`}
        aria-label={activeFilterCount ? `Filters, ${activeFilterCount} active` : "Filters"}
        aria-expanded={isFilterOpen}
        aria-controls="filter-panel"
        onClick={openFilters}
      >
        <i className="fa-solid fa-sliders" aria-hidden="true"></i>
        <span className="filters-toggle-label">Filters</span>
        {activeFilterCount > 0 && <span className="filters-toggle-badge">{activeFilterCount}</span>}
      </button>
    </div>
  );
}

export function ActiveFilterStrip() {
  const filters = useContext(ProductFiltersContext);

  if (!filters?.activeFilterCount || filters.isFilterOpen) {
    return null;
  }

  const { activeChips, resultCount, catalogCount, removeChip, clearFilters } = filters;
  const filterChips = activeChips.filter((chip) => chip.type !== "query");

  if (filterChips.length === 0) {
    return null;
  }

  return (
    <div className="section active-filter-strip" aria-live="polite">
      <div className="active-filter-chips">
        {filterChips.map((chip) => (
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

function FilterPanel() {
  const filters = useContext(ProductFiltersContext);
  const {
    statuses,
    availabilities,
    productLines,
    years,
    sortOrder,
    catalogProductLineGroups,
    catalogYears,
    resultCount,
    toggleStatus,
    toggleAvailability,
    toggleProductLine,
    toggleMainLine,
    toggleYear,
    setSortOrder,
    applyPreset,
    resetPanelFilters,
    closeFilters,
  } = filters;

  const activePresetId = getActivePresetId({ statuses, productLines, years });
  const previouslyFocusedRef = useRef(null);

  useEffect(() => {
    previouslyFocusedRef.current = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      const previouslyFocused = previouslyFocusedRef.current;
      if (previouslyFocused instanceof HTMLElement) {
        previouslyFocused.focus();
      }
    };
  }, []);

  return (
    <FocusTrap
      focusTrapOptions={{
        escapeDeactivates: false,
        allowOutsideClick: true,
        fallbackFocus: "#filter-panel",
      }}
    >
      <div className="filter-layer">
        <button type="button" className="filter-backdrop" aria-label="Close filters" onClick={closeFilters} />
        <div
          id="filter-panel"
          className="filter-panel"
          role="dialog"
          aria-modal="true"
          aria-labelledby="filter-panel-title"
          tabIndex={-1}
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
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="filter-section" aria-labelledby="filter-availability-label">
              <h3 id="filter-availability-label">Availability</h3>
              <div className="filter-pills" role="group" aria-labelledby="filter-availability-label">
                {AVAILABILITY_OPTIONS.map((option) => {
                  const isSelected = (availabilities ?? []).includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      className={`filter-pill availability-${option.id} ${isSelected ? "is-selected" : ""}`}
                      aria-pressed={isSelected}
                      onClick={() => toggleAvailability(option.id)}
                    >
                      {option.label}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="filter-section" aria-labelledby="filter-line-label">
              <h3 id="filter-line-label">Product line</h3>
              <div className="product-line-groups" role="group" aria-labelledby="filter-line-label">
                <div className="filter-pills">
                  {catalogProductLineGroups.map((group) => {
                    const isSelected = isMainProductLineSelected(group, productLines);
                    const isPartial = isMainProductLinePartial(group, productLines);

                    return (
                      <button
                        key={group.id}
                        type="button"
                        className={`filter-pill product-line-main ${isSelected ? "is-selected" : ""} ${
                          isPartial ? "is-partial" : ""
                        }`}
                        aria-pressed={isSelected}
                        onClick={() => toggleMainLine(group.id)}
                      >
                        <ProductLineIcon productLine={group.iconProductLine} />
                        {group.label}
                      </button>
                    );
                  })}
                </div>
                {catalogProductLineGroups
                  .filter((group) => {
                    const isSelected = isMainProductLineSelected(group, productLines);
                    const isPartial = isMainProductLinePartial(group, productLines);
                    return group.subLines.length > 1 && (isSelected || isPartial);
                  })
                  .map((group) => (
                    <div
                      key={`${group.id}-sub`}
                      className="product-line-subLines"
                      role="group"
                      aria-label={`${group.label} sub-lines`}
                    >
                      {group.subLines.map((subLine) => {
                        const isSubSelected = productLines.includes(subLine);
                        return (
                          <button
                            key={subLine}
                            type="button"
                            className={`filter-pill product-line-sub ${isSubSelected ? "is-selected" : ""}`}
                            aria-pressed={isSubSelected}
                            onClick={() => toggleProductLine(subLine)}
                          >
                            {subLine}
                          </button>
                        );
                      })}
                    </div>
                  ))}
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
    </FocusTrap>
  );
}
