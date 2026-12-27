import React, { useContext, useState } from "react";
import { ArrowUp } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import { format, formatDistanceToNow } from "date-fns";
import { CONTACT_EMAIL } from "./contact";
import { BUYERS_GUIDE_PATH, COMPARE_PATH, DEALS_PATH } from "./catalogView";
import { DEFAULT_MENU_ITEMS } from "./defaultMenu";
import { AMAZON_CONTENT_NOTICE, AMAZON_PRICE_NOTICE, AMAZON_STATEMENT } from "./amazonLink";
import { TextWithExternalIcon } from "./ExternalLinkIcon";
import { getMenuItems } from "./menuItems";
import { SiteContentContext } from "./SiteContentContext";
import { SOCIAL_ICONS } from "./socialIcons";
import { darkSourceMedia, useTheme } from "./theme";
import { ThemeSwitch } from "./ThemeSwitch";
import logoDark from "./resources/images/logo-dark.png";
import logoLight from "./resources/images/logo-light.png";

const TAGLINE = "Know when to buy your next Apple product.";
const DISCLAIMER =
  "Apple Blueprints is an independent project not affiliated with Apple Inc. Apple and product names are trademarks of Apple Inc.";

const SOCIAL_LINKS = [
  { name: "X", url: "https://x.com/appleblueprints" },
  { name: "Instagram", url: "https://www.instagram.com/appleblueprints/" },
  { name: "Threads", url: "https://www.threads.com/@appleblueprints" },
  { name: "Bluesky", url: "https://bsky.app/profile/appleblueprints.bsky.social" },
  { name: "Facebook", url: "https://www.facebook.com/1476882978851484" },
  { name: "Pinterest", url: "https://www.pinterest.com/appleblueprints/" },
];
// The pages that help with buying. Every other page in the menu goes under "Browse".
const SHOP_PATHS = [BUYERS_GUIDE_PATH, COMPARE_PATH, DEALS_PATH];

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

function MenuLink({ item }) {
  return item.url.startsWith("/") && !item.url.startsWith("//") ? (
    <Link className="footer-nav-link" to={item.url}>
      {item.title}
    </Link>
  ) : (
    <a className="footer-nav-link" href={item.url}>
      {item.title}
    </a>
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
    .filter(Boolean)
    // The row of social links already covers the CMS "Follow" link to X.
    .filter((item) => !/^https?:\/\/(www\.)?(x|twitter)\.com\//i.test(item.url));
  const shopItems = SHOP_PATHS.map((path) => menuItems.find((item) => item.url === path)).filter(Boolean);
  const browseItems = menuItems.filter((item) => !SHOP_PATHS.includes(item.url));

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
          <ul className="footer-social" aria-label="Follow Apple Blueprints">
            {SOCIAL_LINKS.map(({ name, url }) => (
              <li key={name}>
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                    <path d={SOCIAL_ICONS[name]} />
                  </svg>
                  {name}
                  <span className="visually-hidden"> (opens in a new tab)</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
        <div className="footer-link-groups">
          {[
            ["Shop", shopItems],
            ["Browse", browseItems],
          ].map(([heading, items]) =>
            items.length > 0 ? (
              <nav key={heading} className="footer-nav" aria-label={heading}>
                <p className="footer-nav-heading">{heading}</p>
                {items.map((item) => (
                  <MenuLink key={`${item.title}-${item.url}`} item={item} />
                ))}
              </nav>
            ) : null,
          )}
          <nav className="footer-nav" aria-label="About">
            <p className="footer-nav-heading">About</p>
            <Link className="footer-nav-link" to="/how-we-decide">
              How we decide
            </Link>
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
            <Link className="footer-nav-link" to="/privacy">
              Privacy Policy
            </Link>
          </nav>
        </div>
      </div>

      <div className="footer-bar">
        <ThemeSwitch />
        <button type="button" className="footer-back-to-top" onClick={scrollToTop}>
          Back to top
          <BackToTopIcon />
        </button>
      </div>

      <div className="footer-legal" id="disclaimers">
        <p className="footer-disclaimer">
          {DISCLAIMER} {AMAZON_STATEMENT} Other store links do not currently earn us a commission. Deal order never uses
          commission.
        </p>
        <p className="footer-disclaimer">
          {AMAZON_PRICE_NOTICE} {AMAZON_CONTENT_NOTICE}
        </p>
        <p className="footer-credit">
          © {new Date().getFullYear()} Apple Blueprints. Created by{" "}
          <span className="footer-nowrap">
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
          </span>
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
