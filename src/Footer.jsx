import React, { useContext, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { BUYERS_GUIDE_PATH, isBuyersGuidePath } from "./catalogView";
import { SiteContentContext } from "./SiteContentContext";
import logoDark from "./resources/images/logo-dark.png";
import logoLight from "./resources/images/logo-light.png";

const SITE_LINKS = [
  { title: "Timeline", url: "/" },
  { title: "Buyer's Guide", url: BUYERS_GUIDE_PATH },
];

const TAGLINE = "Tracking rumored, announced, and released Apple hardware.";
const DISCLAIMER =
  "Apple Blueprints is an independent project not affiliated with Apple Inc. Apple and product names are trademarks of Apple Inc.";

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function isSiteLinkCurrent(url, pathname) {
  if (url === "/") {
    return !isBuyersGuidePath(pathname);
  }

  if (url === BUYERS_GUIDE_PATH) {
    return isBuyersGuidePath(pathname);
  }

  return pathname === url;
}

function isExternalUrl(url) {
  return /^(https?:|mailto:)/i.test(url);
}

function BrandLogo() {
  return (
    <picture>
      <source srcSet={logoDark} media="(prefers-color-scheme: dark)" />
      <img className="footer-logo" src={logoLight} alt="Apple Blueprints" width="1848" height="343" decoding="async" />
    </picture>
  );
}

function BackToTopIcon() {
  return (
    <svg className="footer-back-to-top-icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 18.5V6.5M7 11l5-5 5 5" />
    </svg>
  );
}

export function Footer({ lastUpdated }) {
  const siteContentData = useContext(SiteContentContext);
  const location = useLocation();
  const footerItems = (siteContentData?.fields.footerItems ?? [])
    .map((item) => {
      const { fields: { text, url } = {} } = item || {};
      if (!text || !url) {
        return null;
      }
      return { text: String(text), url: String(url) };
    })
    .filter(Boolean);

  const handleBrandClick = (event) => {
    if (location.pathname !== "/") {
      return;
    }

    event.preventDefault();
    scrollToTop();
  };

  return (
    <footer id="footer" className="section">
      <div className="footer-top">
        <div className="footer-brand-row">
          <Link
            className="footer-brand-link"
            to="/#top"
            aria-label="Apple Blueprints home"
            title="Apple Blueprints home"
            onClick={handleBrandClick}
          >
            <BrandLogo />
          </Link>
          <button type="button" className="footer-back-to-top" onClick={scrollToTop}>
            Back to top
            <BackToTopIcon />
          </button>
        </div>
        <p className="footer-tagline">{TAGLINE}</p>
      </div>

      <div className="footer-navs">
        <nav className="footer-nav" aria-label="Footer">
          {SITE_LINKS.map((item) => {
            const current = isSiteLinkCurrent(item.url, location.pathname);

            return (
              <Link
                key={item.url}
                className={`footer-nav-link${current ? " is-current" : ""}`}
                to={item.url}
                aria-current={current ? "page" : undefined}
              >
                {item.title}
              </Link>
            );
          })}
        </nav>

        {footerItems.length > 0 && (
          <nav className="footer-nav footer-nav-links" aria-label="Footer links">
            {footerItems.map((item) => {
              const external = isExternalUrl(item.url);
              const opensNewTab = /^https?:/i.test(item.url);

              return (
                <a
                  key={`${item.text}-${item.url}`}
                  className="footer-nav-link"
                  href={item.url}
                  {...(opensNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                  {...(external && opensNewTab ? { "aria-label": `${item.text} (opens in a new tab)` } : {})}
                >
                  {item.text}
                </a>
              );
            })}
          </nav>
        )}
      </div>

      <div className="footer-legal">
        <p className="footer-disclaimer">{DISCLAIMER}</p>
        <p className="footer-credit">
          © {new Date().getFullYear()} Apple Blueprints. Created by{" "}
          <a href="https://www.fatheennizam.com/" target="_blank" rel="noopener noreferrer">
            Fatheen Nizam
          </a>
          .
          {lastUpdated ? (
            <>
              {" "}
              <LastUpdated lastUpdated={lastUpdated} />
            </>
          ) : null}
        </p>
      </div>
    </footer>
  );
}

function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
  document.getElementById("site-title")?.focus({ preventScroll: true });
}

function LastUpdated({ lastUpdated }) {
  const [showRelativeTime, setShowRelativeTime] = useState(true);
  const relativeTime = formatDistanceToNow(lastUpdated, { addSuffix: true });
  const actualDate = format(new Date(lastUpdated), "MMMM d, yyyy, h:mm a");

  return (
    <span className="footer-updated">
      Last updated{" "}
      <button
        type="button"
        className="last-updated-time"
        onClick={() => setShowRelativeTime((current) => !current)}
        title="Click to toggle"
        aria-label={`Toggle time format, ${showRelativeTime ? relativeTime : actualDate}`}
      >
        {showRelativeTime ? relativeTime : actualDate}
      </button>
    </span>
  );
}
