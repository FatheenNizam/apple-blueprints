import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BadgeCheck,
  BatteryFull,
  Camera,
  ChevronDown,
  Cpu,
  Fingerprint,
  HardDrive,
  HeartPulse,
  Monitor,
  Ruler,
  ShoppingBag,
  Sparkles,
  Tag,
  Volume2,
  Wifi,
} from "lucide-react";
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  COMPARE_HEADING,
  COMPARE_INTRO,
  COMPARE_MOBILE_MEDIA_QUERY,
  buildComparePath,
  buildCompareProductModel,
  buildCompareRows,
  COMPARE_EMPTY_VALUE,
  COMPARE_SPEC_ROWS,
  fitCompareSlugsToCount,
  getCompareCategoryOptions,
  getCompareDefaultSlotCount,
  getComparePickerGroups,
  isComparePresetActive,
  parseCompareProductSlugs,
  readCompareIsMobileViewport,
  replaceCompareSlug,
  resolveComparePresets,
  resolveCompareProducts,
} from "./compareCatalog";
import { getProductDetailPath } from "./catalogView";
import { TextWithExternalIcon } from "./ExternalLinkIcon";
import { getProductImageSrcSet } from "./productFacts";
import { VerdictIcon } from "./VerdictIcon";
import { imageVariant } from "./imageUrl";
import { CurrentPrice, ReferencePrice, SavingsBadge } from "./DealPrice";
import { PriceText } from "./PriceText.jsx";

// One icon per heading, so a long comparison is quick to scan.
const ROW_ICONS = {
  "buyers-guide": ShoppingBag,
  "active-deals": Tag,
  chip: Cpu,
  display: Monitor,
  camera: Camera,
  battery: BatteryFull,
  storage: HardDrive,
  connectivity: Wifi,
  design: Ruler,
  biometrics: Fingerprint,
  audio: Volume2,
  health: HeartPulse,
  features: Sparkles,
  sources: BadgeCheck,
};

export function Compare({ products }) {
  const catalog = products ?? [];
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const onCompareHome = location.pathname === "/compare" || location.pathname === "/compare/";
  const querySlugs = parseCompareProductSlugs(searchParams.toString());
  const presets = useMemo(() => resolveComparePresets(catalog), [catalog]);
  const [isMobileViewport, setIsMobileViewport] = useState(() => readCompareIsMobileViewport());
  const slotCount = getCompareDefaultSlotCount(isMobileViewport);
  const activeSlugs = useMemo(
    () => fitCompareSlugsToCount(catalog, querySlugs, slotCount),
    [catalog, querySlugs, slotCount],
  );
  const selectedProducts = useMemo(() => resolveCompareProducts(catalog, activeSlugs), [catalog, activeSlugs]);
  const selectedSlugs = selectedProducts.map((product) => product.fields.slug);
  const visibleSlugs = selectedSlugs.slice(0, slotCount);
  const [openPicker, setOpenPicker] = useState(null);
  const models = useMemo(
    () => selectedProducts.slice(0, slotCount).map((product) => buildCompareProductModel(product, catalog)),
    [catalog, selectedProducts, slotCount],
  );
  const rows = useMemo(() => buildCompareRows(models), [models]);
  const slots = Array.from({ length: slotCount }, (_, index) => selectedProducts[index] ?? null);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }

    const media = window.matchMedia(COMPARE_MOBILE_MEDIA_QUERY);
    const syncViewport = () => setIsMobileViewport(media.matches);
    syncViewport();
    media.addEventListener("change", syncViewport);
    return () => media.removeEventListener("change", syncViewport);
  }, []);

  useEffect(() => {
    if (!onCompareHome || catalog.length === 0 || activeSlugs.length === 0) {
      return;
    }

    if (activeSlugs.join(",") !== querySlugs.join(",")) {
      navigate(buildComparePath(activeSlugs), { replace: true });
    }
  }, [activeSlugs, catalog.length, navigate, onCompareHome, querySlugs]);

  const updateSlugs = (nextSlugs) => {
    const fitted = fitCompareSlugsToCount(catalog, nextSlugs, slotCount);
    if (onCompareHome) {
      navigate(buildComparePath(fitted), { replace: true });
    }
  };

  const handleSelect = (index, slug) => {
    const next = replaceCompareSlug(selectedSlugs, index, slug, Math.max(slotCount, selectedSlugs.length));
    updateSlugs(next);
    setOpenPicker(null);
  };

  const applyPreset = (preset) => {
    updateSlugs(preset.slugs);
    setOpenPicker(null);
  };

  return (
    <div id="compare" className="section compare-page">
      <div className="compare-header">
        <div className="buy-guide-intro">
          <h2>{COMPARE_HEADING}</h2>
          <p>{COMPARE_INTRO}</p>
        </div>
      </div>

      {presets.length > 0 && (
        <ul className="compare-presets" aria-label="Quick comparisons">
          {presets.map((preset) => {
            const active = isComparePresetActive(preset.slugs, selectedSlugs, slotCount);
            return (
              <li key={preset.id}>
                <button
                  type="button"
                  className={`compare-preset${active ? " is-selected" : ""}`}
                  aria-pressed={active}
                  onClick={() => applyPreset(preset)}
                >
                  {preset.label}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className={`compare-board cols-${slotCount}`} data-columns={slotCount}>
        <div className="compare-grid compare-hero-grid">
          {slots.map((product, index) => (
            <div className="compare-column" key={`column-${index}`}>
              <CompareSlot
                index={index}
                product={product}
                catalog={catalog}
                excludeSlugs={visibleSlugs.filter((slug) => slug !== product?.fields?.slug)}
                open={openPicker === index}
                onToggle={() => setOpenPicker((current) => (current === index ? null : index))}
                onClose={() => setOpenPicker(null)}
                onSelect={(slug) => handleSelect(index, slug)}
              />
              {product ? (
                <CompareHeaderCard product={product} model={models[index]} />
              ) : (
                <span className="compare-empty-header">Choose a product</span>
              )}
            </div>
          ))}
        </div>

        {models.length >= 1 &&
          rows.map((row) => {
            const Icon = ROW_ICONS[row.id];
            return (
              <section className="compare-section" key={row.id} aria-labelledby={`compare-section-${row.id}`}>
                <h3 className="compare-section-heading" id={`compare-section-${row.id}`}>
                  {Icon && <Icon aria-hidden="true" focusable="false" />}
                  {row.label}
                </h3>
                <div className="compare-grid">
                  {slots.map((product, index) => (
                    <div className="compare-spec-cell" key={`${row.id}-${index}`}>
                      {models[index] ? (
                        <CompareCell rowId={row.id} model={models[index]} />
                      ) : (
                        <span className="compare-missing">Select a product</span>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
      </div>
    </div>
  );
}

function CompareSlot({ index, product, catalog, excludeSlugs, open, onToggle, onClose, onSelect }) {
  const slotNumber = index + 1;

  return (
    <div className="compare-slot">
      <p className="compare-slot-label visually-hidden">Product {slotNumber}</p>
      <button
        type="button"
        className="compare-slot-trigger"
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={onToggle}
      >
        <span className="compare-slot-trigger-label">
          {product ? product.fields.productName : "Choose a product"}
        </span>
        <CompareChevron />
      </button>
      {open && (
        <ComparePicker
          catalog={catalog}
          excludeSlugs={excludeSlugs}
          selectedSlug={product?.fields?.slug}
          onSelect={onSelect}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function ComparePicker({ catalog, excludeSlugs, selectedSlug, onSelect, onClose }) {
  const [query, setQuery] = useState("");
  const [categoryId, setCategoryId] = useState(null);
  const searchRef = useRef(null);
  const panelRef = useRef(null);
  const categories = useMemo(() => getCompareCategoryOptions(), []);
  const groups = useMemo(
    () => getComparePickerGroups(catalog, { query, categoryId, excludeSlugs }),
    [catalog, query, categoryId, excludeSlugs],
  );

  useEffect(() => {
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    const onPointerDown = (event) => {
      if (!panelRef.current?.contains(event.target) && !event.target.closest?.(".compare-slot-trigger")) {
        onClose();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [onClose]);

  return (
    <div className="compare-picker" ref={panelRef}>
      <label className="visually-hidden" htmlFor="compare-picker-search">
        Search products
      </label>
      <input
        id="compare-picker-search"
        ref={searchRef}
        className="compare-picker-search"
        type="search"
        value={query}
        placeholder="Search by name or category"
        onChange={(event) => setQuery(event.target.value)}
      />
      <div className="compare-picker-categories" role="tablist" aria-label="Product categories">
        <button
          type="button"
          role="tab"
          aria-selected={!categoryId}
          className={`compare-picker-category${!categoryId ? " is-selected" : ""}`}
          onClick={() => setCategoryId(null)}
        >
          All
        </button>
        {categories.map((category) => (
          <button
            key={category.id}
            type="button"
            role="tab"
            aria-selected={categoryId === category.id}
            className={`compare-picker-category${categoryId === category.id ? " is-selected" : ""}`}
            onClick={() => setCategoryId(category.id)}
          >
            {category.label}
          </button>
        ))}
      </div>
      <div className="compare-picker-results" role="listbox" aria-label="Catalog products">
        {groups.length === 0 ? (
          <p className="compare-picker-empty">No products match that search.</p>
        ) : (
          groups.map((group) => (
            <div key={group.id} className="compare-picker-group">
              <p className="compare-picker-group-label">{group.label}</p>
              {group.products.map((product) => {
                const selected = product.fields.slug === selectedSlug;
                return (
                  <button
                    key={product.fields.slug}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    className={`compare-picker-option${selected ? " is-selected" : ""}`}
                    onClick={() => onSelect(product.fields.slug)}
                  >
                    <span>{product.fields.productName}</span>
                    <span className="compare-picker-option-line">{product.fields.productLine}</span>
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function CompareChevron() {
  return <ChevronDown className="compare-slot-trigger-chevron" aria-hidden="true" focusable="false" />;
}

function CompareHeaderCard({ product, model }) {
  const location = useLocation();
  const imageUrl = model?.imageUrl;
  const detailPath = `${getProductDetailPath(product.fields.slug, "/compare")}${location.search}`;

  return (
    <div className="compare-header-card">
      {imageUrl ? (
        <img
          className="compare-header-image"
          src={imageVariant(imageUrl, { h: 220 })}
          srcSet={getProductImageSrcSet(imageUrl)}
          alt=""
        />
      ) : (
        <div className="compare-header-image is-empty" aria-hidden="true" />
      )}
      <h3 className="compare-header-name">
        <Link className="compare-header-title" to={detailPath}>
          {model.name}
        </Link>
      </h3>
      {model.priceLabel ? <p className="compare-header-price">
          <PriceText>{model.priceLabel}</PriceText>
        </p> : null}
    </div>
  );
}

function CompareCell({ rowId, model }) {
  if (rowId === "buyers-guide") {
    return (
      <div className="compare-guide-cell">
        {model.verdictLabel ? (
          <span className={`verdict-pill verdict-${model.verdict}`}><VerdictIcon verdict={model.verdict} />{model.verdictLabel}</span>
        ) : null}
        <p>{model.releaseDateLabel || COMPARE_EMPTY_VALUE}</p>
        {model.releaseAgeLabel ? <p className="compare-muted">{model.releaseAgeLabel}</p> : null}
        {model.cycleContext ? <p>{model.cycleContext}</p> : null}
      </div>
    );
  }

  if (rowId === "active-deals") {
    if (!model.deal) {
      return <p className="compare-missing">{COMPARE_EMPTY_VALUE}</p>;
    }

    return (
      <p>
        <Link className="compare-deal-link" to={model.deal.href}>
          Refurbished from <CurrentPrice deal={model.deal.deal} /> <ReferencePrice deal={model.deal.deal} />{" "}
          <SavingsBadge deal={model.deal.deal} />
        </Link>
      </p>
    );
  }

  if (COMPARE_SPEC_ROWS.some((row) => row.id === rowId)) {
    return <p>{model.specs?.[rowId] || COMPARE_EMPTY_VALUE}</p>;
  }

  if (rowId === "features") {
    if (!model.features.length) {
      return <p className="compare-missing">{COMPARE_EMPTY_VALUE}</p>;
    }

    return (
      <ul className="compare-feature-list">
        {model.features.map((feature) => (
          <li key={feature}>{feature}</li>
        ))}
      </ul>
    );
  }

  if (rowId === "sources") {
    if (!model.sources.length) {
      return <p className="compare-missing">{COMPARE_EMPTY_VALUE}</p>;
    }

    return (
      <ul className="compare-source-list">
        {model.sources.map((source) => (
          <li key={`${source.publisher}-${source.url}`}>
            <a href={source.url} target="_blank" rel="noopener noreferrer" className="external-text-link">
              <TextWithExternalIcon text={source.publisher === "Image source" ? "Image source" : source.title} />
              <span className="visually-hidden"> (opens in a new tab)</span>
            </a>
          </li>
        ))}
      </ul>
    );
  }

  return null;
}
