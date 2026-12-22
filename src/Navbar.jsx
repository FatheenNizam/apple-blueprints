import React, { useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BUYERS_GUIDE_PATH,
  COMPARE_PATH,
  DEALS_PATH,
  EXPLORE_PATH,
  getCatalogHomePath,
  isBuyersGuidePath,
  isComparePath,
  isDealsPath,
  isExplorePath,
} from "./catalogView";
import { ProductFiltersContext } from "./ProductFiltersContext";
import { SiteContentContext } from "./SiteContentContext";
import logoDark from "./resources/images/logo-dark.png";
import logoLight from "./resources/images/logo-light.png";

const DESKTOP_NAV_QUERY = "(min-width: 768px)";
const MENU_ID = "navbar-menu";
const SEARCH_INPUT_ID = "product-search-input";

const FALLBACK_MENU_ITEMS = [
  { title: "Timeline", url: "/" },
  { title: "Buyer's Guide", url: BUYERS_GUIDE_PATH },
  { title: "Explore", url: EXPLORE_PATH },
  { title: "Deals", url: DEALS_PATH },
  { title: "Compare", url: COMPARE_PATH },
];

function normalizeMenuItems(menuItems) {
  const fromContent = (menuItems ?? [])
    .map((item) => {
      const { fields: { title, url } = {} } = item || {};
      if (!title) {
        return null;
      }
      return { title: String(title), url: url || "#" };
    })
    .filter(Boolean);

  const seen = new Set(fromContent.map((item) => item.title.trim().toLowerCase()));
  const extras = FALLBACK_MENU_ITEMS.filter((item) => !seen.has(item.title.toLowerCase()));
  return [...fromContent, ...extras];
}

function isElementVisible(element) {
  if (!element?.getBoundingClientRect) {
    return false;
  }
  const style = window.getComputedStyle(element);
  if (style.display === "none" || style.visibility === "hidden") {
    return false;
  }
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function isNavItemCurrent(url, pathname) {
  const path =
    String(url || "")
      .split("?")[0]
      .split("#")[0] || "/";

  if (path === "/") {
    const currentPath = String(pathname || "/");
    return currentPath === "/" || currentPath.startsWith("/product/");
  }

  if (path === BUYERS_GUIDE_PATH) {
    return isBuyersGuidePath(pathname);
  }

  if (path === EXPLORE_PATH) {
    return isExplorePath(pathname);
  }

  if (path === COMPARE_PATH) {
    return isComparePath(pathname);
  }

  if (path === DEALS_PATH) {
    return isDealsPath(pathname);
  }

  return pathname === path;
}

function NavbarLink({ href, className, onClick, current, children }) {
  const isAppPath = typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
  const ariaCurrent = current ? "page" : undefined;

  if (isAppPath) {
    return (
      <Link to={href} className={className} aria-current={ariaCurrent} onClick={onClick}>
        {children}
      </Link>
    );
  }

  return (
    <a className={className} href={href || "#"} aria-current={ariaCurrent} onClick={onClick}>
      {children}
    </a>
  );
}

function SearchIcon() {
  return (
    <svg className="navbar-icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="11" cy="11" r="6.25" />
      <path d="M16 16.5 20 20.5" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg className="navbar-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 7.5h14M5 12h14M5 16.5h14" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg className="navbar-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6.5 6.5 17.5 17.5M17.5 6.5 6.5 17.5" />
    </svg>
  );
}

export function Navbar() {
  const siteContentData = useContext(SiteContentContext);
  const filters = useContext(ProductFiltersContext);
  const location = useLocation();
  const navigate = useNavigate();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const shellRef = useRef(null);
  const menuButtonRef = useRef(null);
  const menuItems = normalizeMenuItems(siteContentData?.fields.menuItems);
  const onHome = location.pathname === "/";

  useEffect(() => {
    setIsMenuOpen(false);
  }, [location.pathname, location.hash]);

  useEffect(() => {
    const media = window.matchMedia(DESKTOP_NAV_QUERY);
    const closeOnDesktop = () => {
      if (media.matches) {
        setIsMenuOpen(false);
      }
    };

    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) {
      return undefined;
    }

    const onKeyDown = (event) => {
      if (event.key !== "Escape") {
        return;
      }
      setIsMenuOpen(false);
      menuButtonRef.current?.focus();
    };

    const onPointerDown = (event) => {
      if (!shellRef.current?.contains(event.target)) {
        setIsMenuOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [isMenuOpen]);

  const closeMenu = () => setIsMenuOpen(false);

  const focusCatalogSearch = () => {
    const behavior = prefersReducedMotion() ? "auto" : "smooth";

    const tryFocus = (attemptsLeft) => {
      const input = document.getElementById(SEARCH_INPUT_ID);
      if (!isElementVisible(input)) {
        if (attemptsLeft > 0) {
          window.setTimeout(() => tryFocus(attemptsLeft - 1), 50);
        }
        return;
      }

      if (filters?.focusSearch) {
        filters.focusSearch();
        return;
      }

      input.scrollIntoView({ block: "center", behavior });
      input.focus();
    };

    tryFocus(10);
  };

  const handleSearch = () => {
    setIsMenuOpen(false);
    const onProductPage = location.pathname.includes("/product/");
    const input = document.getElementById(SEARCH_INPUT_ID);
    const canFocusInPlace = !onProductPage && isElementVisible(input);

    if (!canFocusInPlace) {
      const homePath = onProductPage ? getCatalogHomePath(location.pathname) : "/";
      const destination =
        isExplorePath(homePath) ||
        isExplorePath(location.pathname) ||
        isComparePath(homePath) ||
        isComparePath(location.pathname) ||
        isDealsPath(homePath) ||
        isDealsPath(location.pathname)
          ? "/"
          : homePath;
      if (location.pathname !== destination) {
        navigate(destination);
      }
    }

    window.setTimeout(focusCatalogSearch, canFocusInPlace ? 0 : 50);
  };

  const handleBrandClick = (event) => {
    setIsMenuOpen(false);
    if (location.pathname !== "/") {
      return;
    }

    event.preventDefault();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
    if (location.hash !== "#top") {
      navigate("/#top", { replace: true });
    }
  };

  return (
    <>
      <div className="navbar-shell" ref={shellRef}>
        <nav id="navbar" aria-label="Main navigation">
          <h1 className="navbar-brand">
            <Link
              id="site-title"
              to="/#top"
              aria-current={onHome ? "page" : undefined}
              title="Apple Blueprints home"
              onClick={handleBrandClick}
            >
              <picture>
                <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
                <img
                  className="navbar-logo"
                  src={logoLight}
                  alt="Apple Blueprints"
                  width="862"
                  height="160"
                  decoding="async"
                />
              </picture>
            </Link>
          </h1>
          <div className="navbar-links">
            {menuItems.map((item) => {
              const current = isNavItemCurrent(item.url, location.pathname);

              return (
                <NavbarLink
                  key={`desktop-${item.title}-${item.url}`}
                  href={item.url}
                  className={`navbar-link${current ? " is-current" : ""}`}
                  current={current}
                  onClick={closeMenu}
                >
                  {item.title}
                </NavbarLink>
              );
            })}
          </div>
          <div className="navbar-actions">
            <button type="button" className="navbar-icon-button" aria-label="Search products" onClick={handleSearch}>
              <SearchIcon />
            </button>
            <button
              type="button"
              ref={menuButtonRef}
              className="navbar-icon-button navbar-menu-button"
              aria-label="Menu"
              aria-expanded={isMenuOpen}
              aria-controls={MENU_ID}
              onClick={() => setIsMenuOpen((open) => !open)}
            >
              {isMenuOpen ? <CloseIcon /> : <MenuIcon />}
            </button>
          </div>
        </nav>
        <div id={MENU_ID} className="navbar-dropdown" hidden={!isMenuOpen}>
          <nav aria-label="Menu">
            {menuItems.map((item) => {
              const current = isNavItemCurrent(item.url, location.pathname);

              return (
                <NavbarLink
                  key={`menu-${item.title}-${item.url}`}
                  href={item.url}
                  className={`navbar-dropdown-link${current ? " is-current" : ""}`}
                  current={current}
                  onClick={closeMenu}
                >
                  {item.title}
                </NavbarLink>
              );
            })}
          </nav>
        </div>
      </div>
    </>
  );
}
