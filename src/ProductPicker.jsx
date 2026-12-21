import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { filterCatalogForPicker, getPickerYearLabel } from "./compareState";
import { statusLabels } from "./statusLabels";

export function ProductPicker({ id, label, products, selectedProduct, excludeSlug, lineKey, onSelect }) {
  const generatedId = useId();
  const pickerId = id || generatedId;
  const listboxId = `${pickerId}-listbox`;
  const searchId = `${pickerId}-search`;
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const rootRef = useRef(null);
  const searchRef = useRef(null);
  const buttonRef = useRef(null);

  const options = useMemo(
    () => filterCatalogForPicker(products, query, { excludeSlug, lineKey }),
    [products, query, excludeSlug, lineKey],
  );

  useEffect(() => {
    if (!isOpen) {
      return undefined;
    }

    const handlePointerDown = (event) => {
      if (!rootRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setActiveIndex(0);
      const timeout = setTimeout(() => searchRef.current?.focus(), 0);
      return () => clearTimeout(timeout);
    }

    return undefined;
  }, [isOpen]);

  const closePicker = () => {
    setIsOpen(false);
    buttonRef.current?.focus();
  };

  const chooseProduct = (product) => {
    onSelect(product.fields.slug);
    closePicker();
  };

  const handleButtonKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      setIsOpen(true);
    }
  };

  const handleSearchKeyDown = (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closePicker();
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) => Math.min(current + 1, Math.max(options.length - 1, 0)));
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) => Math.max(current - 1, 0));
      return;
    }

    if (event.key === "Enter") {
      event.preventDefault();
      const option = options[activeIndex];
      if (option) {
        chooseProduct(option);
      }
    }
  };

  const selectedName = selectedProduct?.fields?.productName || "Choose a product";

  return (
    <div className="product-picker" ref={rootRef}>
      <label className="product-picker-label" htmlFor={pickerId}>
        {label}
      </label>
      <button
        ref={buttonRef}
        id={pickerId}
        type="button"
        className="product-picker-button"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        onClick={() => setIsOpen((current) => !current)}
        onKeyDown={handleButtonKeyDown}
      >
        <span className="product-picker-value">{selectedName}</span>
        <span className="product-picker-caret" aria-hidden="true">
          ▾
        </span>
      </button>
      {isOpen && (
        <div className="product-picker-panel">
          <label className="visually-hidden" htmlFor={searchId}>
            Search products for {label}
          </label>
          <input
            ref={searchRef}
            id={searchId}
            className="product-picker-search"
            type="search"
            value={query}
            placeholder="Search products"
            autoComplete="off"
            onChange={(event) => {
              setQuery(event.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleSearchKeyDown}
          />
          <ul id={listboxId} className="product-picker-list" role="listbox" aria-label={label}>
            {options.length === 0 ? (
              <li className="product-picker-empty">No matching products</li>
            ) : (
              options.map((product, index) => {
                const isSelected = product.fields.slug === selectedProduct?.fields?.slug;
                return (
                  <li
                    key={product.fields.slug}
                    role="option"
                    aria-selected={isSelected}
                    className={`product-picker-option ${index === activeIndex ? "is-active" : ""} ${
                      isSelected ? "is-selected" : ""
                    }`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => chooseProduct(product)}
                  >
                    <span className="product-picker-option-name">{product.fields.productName}</span>
                    <span className="product-picker-option-meta">
                      {[getPickerYearLabel(product), statusLabels[product.fields.status] ?? product.fields.status]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
