import React, { useContext, useState } from "react";
import { formatDistanceToNow, format } from "date-fns";
import { SiteContentContext } from "./SiteContentContext";

export function Footer({ lastUpdated }) {
  const siteContentData = useContext(SiteContentContext);

  return (
    <footer id="footer" className="section">
      <nav id="footer-button-container" aria-label="Footer navigation">
        {siteContentData?.fields.footerItems?.map((item, index) => {
          const { fields: { text, icon, url } = {} } = item || {};

          return text && icon && url ? (
            <a
              key={index}
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-button"
              aria-label={`${text} (opens in a new tab)`}
            >
              <i className={icon} aria-hidden="true"></i>&nbsp;&nbsp;{text}
            </a>
          ) : null;
        })}
      </nav>

      {lastUpdated && <LastUpdated lastUpdated={lastUpdated} />}
    </footer>
  );
}

function LastUpdated({ lastUpdated }) {
  const [showRelativeTime, setShowRelativeTime] = useState(true);
  const relativeTime = formatDistanceToNow(lastUpdated, { addSuffix: true });
  const actualDate = format(new Date(lastUpdated), "MMMM d, yyyy, h:mm a");

  const handleClick = () => {
    setShowRelativeTime(!showRelativeTime);
  };

  const siteContentData = useContext(SiteContentContext);

  return (
    <div className="footer-text-container">
      <p className="footer-text disclaimer-text">
        {siteContentData?.fields.footerText} Created by{" "}
        <a href="https://www.fatheennizam.com/" target="_blank" rel="noopener noreferrer">
          Fatheen Nizam
        </a>
        .
      </p>
      <p className="footer-text last-updated-text">
        Last updated{" "}
        <button
          type="button"
          className="last-updated-time"
          onClick={handleClick}
          title="Click to toggle"
          aria-label={`Toggle time format, ${showRelativeTime ? relativeTime : actualDate}`}
        >
          {showRelativeTime ? relativeTime : actualDate}
        </button>
      </p>
    </div>
  );
}
