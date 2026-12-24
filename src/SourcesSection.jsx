import React, { useState } from "react";
import { ChevronDown } from "lucide-react";
import { ExternalLinkIcon } from "./ExternalLinkIcon";
import { formatSourcesCountLabel, getModalSourceEntries } from "./productModal";

export function SourcesSection({ product }) {
  const [expanded, setExpanded] = useState(false);
  const entries = getModalSourceEntries(product);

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
          <span className="product-sources-count">{formatSourcesCountLabel(entries, product?.fields?.status)}</span>
        </span>
        <ChevronDown className={`product-sources-chevron ${expanded ? "is-open" : ""}`} aria-hidden="true" />
      </button>
      {expanded && (
        <ul id="product-sources-list" className="product-sources" role="list">
          {entries.map((entry) => (
            <li key={`${entry.publisher}-${entry.url}`}>
              <span className="product-source-publisher">{entry.publisher}</span>
              <a href={entry.url} target="_blank" rel="noopener noreferrer" className="source-link">
                <SourceTitle title={entry.title} />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// The last word and the icon stay together, so the icon never wraps or floats on its own.
function SourceTitle({ title }) {
  const words = String(title ?? "").trim().split(/\s+/);
  const last = words.pop();

  return (
    <>
      {words.length > 0 && <span className="source-link-text">{words.join(" ")} </span>}
      <span className="source-link-tail">
        <span className="source-link-text">{last}</span>
        <ExternalLinkIcon className="external-link-icon source-link-icon" />
      </span>
    </>
  );
}
