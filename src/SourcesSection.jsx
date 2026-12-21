import React, { useState } from "react";
import { formatSourcesCountLabel, parseSourceEntry } from "./productModal";

export function SourcesSection({ sources, status }) {
  const [expanded, setExpanded] = useState(false);
  const entries = (sources ?? []).map(parseSourceEntry).filter((entry) => entry.url);

  if (entries.length === 0) {
    return null;
  }

  return (
    <section className="product-sources-section" aria-labelledby="product-sources-heading">
      <button
        type="button"
        className="product-sources-toggle"
        aria-expanded={expanded}
        aria-controls="product-sources-list"
        onClick={() => setExpanded((value) => !value)}
      >
        <span className="product-sources-toggle-copy">
          <span id="product-sources-heading">Sources</span>
          <span className="product-sources-count">{formatSourcesCountLabel(entries, status)}</span>
        </span>
        <span className={`product-sources-chevron ${expanded ? "is-open" : ""}`} aria-hidden="true" />
      </button>
      {expanded && (
        <ul id="product-sources-list" className="product-sources" role="list">
          {entries.map((entry) => (
            <li key={entry.url}>
              <span className="product-source-publisher">{entry.publisher}</span>
              <a href={entry.url} target="_blank" rel="noopener noreferrer" className="source-link">
                <span className="source-link-text">{entry.title}</span>
                <i className="fa-solid fa-arrow-up-right-from-square source-link-icon" aria-hidden="true"></i>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
