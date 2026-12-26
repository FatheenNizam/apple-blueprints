import React, { useContext, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { CONTACT_EMAIL } from "./contact";
import { DEFAULT_MENU_ITEMS } from "./defaultMenu";
import { AMAZON_CONTENT_NOTICE, AMAZON_PRICE_NOTICE, AMAZON_STATEMENT } from "./amazonLink";
import { TextWithExternalIcon } from "./ExternalLinkIcon";
import { getMenuItems } from "./menuItems";
import { SiteContentContext } from "./SiteContentContext";
import { darkSourceMedia, useTheme } from "./theme";
import { ThemeSwitch } from "./ThemeSwitch";
import logoDark from "./resources/images/logo-dark.png";
import logoLight from "./resources/images/logo-light.png";

const TAGLINE = "Tracking rumored, announced, and released Apple hardware.";
const DISCLAIMER =
  "Apple Blueprints is an independent project not affiliated with Apple Inc. Apple and product names are trademarks of Apple Inc.";

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ?? false;
}

function BrandLogo() {
  const theme = useTheme();

  return (
    <picture>
      <source srcSet={logoDark} media={darkSourceMedia(theme)} />
      <img className="footer-logo" src={logoLight} alt="Apple Blueprints" width="600" height="112" decoding="async" />
    </picture>
  );
}

function BackToTopIcon() {
  return <ArrowUp className="footer-back-to-top-icon" aria-hidden="true" />;
}

export function Footer({ lastUpdated }) {
  const siteContentData = useContext(SiteContentContext);
  const location = useLocation();
  const menuItems = getMenuItems(siteContentData?.fields.menuItems, DEFAULT_MENU_ITEMS);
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
        <div className="footer-brand">
          <Link
            className="footer-brand-link"
            to="/"
            aria-label="Apple Blueprints home"
            title="Apple Blueprints home"
            onClick={handleBrandClick}
          >
            <BrandLogo />
          </Link>
          <p className="footer-tagline">{TAGLINE}</p>
        </div>
        <button type="button" className="footer-back-to-top" onClick={scrollToTop}>
          Back to top
          <BackToTopIcon />
        </button>
        <div className="footer-link-groups">
          <nav className="footer-nav footer-catalog-nav" aria-label="Catalog">
            <p className="footer-nav-heading">Pages</p>
            {menuItems.map((item) =>
              item.url.startsWith("/") && !item.url.startsWith("//") ? (
                <Link key={`${item.title}-${item.url}`} className="footer-nav-link" to={item.url}>
                  {item.title}
                </Link>
              ) : (
                <a key={`${item.title}-${item.url}`} className="footer-nav-link" href={item.url}>
                  {item.title}
                </a>
              ),
            )}
          </nav>
          {footerItems.length > 0 && (
            <nav className="footer-nav footer-connect-nav" aria-label="Footer links">
              <p className="footer-nav-heading">Connect</p>
              {footerItems.map((item) => {
                const opensNewTab = /^https?:/i.test(item.url);
                const isSuggestEdit = item.text.trim().toLowerCase() === "suggest edit";

                return (
                  <a
                    key={`${item.text}-${item.url}`}
                    className="footer-nav-link"
                    // The CMS link may still carry the old inbox and an unfilled placeholder.
                    href={item.url.replace("appleblueprints@gmail.com", CONTACT_EMAIL).replace(": [Product name]", "")}
                    {...(opensNewTab ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    {...(opensNewTab ? { "aria-label": `${item.text} (opens in a new tab)` } : {})}
                  >
                    {opensNewTab && !isSuggestEdit ? <TextWithExternalIcon text={item.text} /> : item.text}
                  </a>
                );
              })}
            </nav>
          )}
        </div>
      </div>

      <div className="footer-legal" id="disclaimers">
        <ThemeSwitch />
        <p className="footer-disclaimer">{DISCLAIMER}</p>
        <p className="footer-disclaimer">
          {AMAZON_STATEMENT} Other store links do not currently earn us a commission. Deal order never uses commission.
        </p>
        <p className="footer-disclaimer">{AMAZON_PRICE_NOTICE}</p>
        <p className="footer-disclaimer">{AMAZON_CONTENT_NOTICE}</p>
        <p className="footer-disclaimer">
          <Link className="external-text-link" to="/guides">
            Which should I buy?
          </Link>
          {" · "}
          <Link className="external-text-link" to="/how-we-decide">
            How we decide
          </Link>
          {" · "}
          <Link className="external-text-link" to="/privacy">
            Privacy Policy
          </Link>
        </p>
        <p className="footer-credit">
          © {new Date().getFullYear()} Apple Blueprints. Created by{" "}
          <a
            className="external-text-link"
            href="https://www.fatheennizam.com/"
            target="_blank"
            rel="noopener noreferrer"
          >
            <TextWithExternalIcon text="Fatheen Nizam" />
            <span className="visually-hidden"> (opens in a new tab)</span>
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
