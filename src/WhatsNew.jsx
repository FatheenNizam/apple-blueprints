import React from "react";
import { getFeatureIconId } from "./featureIcons";

const ICON_PATHS = {
  chip: (
    <>
      <rect x="7" y="7" width="10" height="10" rx="1.5" />
      <path d="M9 3v4M12 3v4M15 3v4M9 17v4M12 17v4M15 17v4M3 9h4M3 12h4M3 15h4M17 9h4M17 12h4M17 15h4" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8.5h3l1.4-2h7.2L17 8.5h3A1.5 1.5 0 0 1 21.5 10v8A1.5 1.5 0 0 1 20 19.5H4A1.5 1.5 0 0 1 2.5 18v-8A1.5 1.5 0 0 1 4 8.5Z" />
      <circle cx="12" cy="14" r="3.2" />
    </>
  ),
  display: (
    <>
      <rect x="3.5" y="5" width="17" height="12" rx="1.8" />
      <path d="M8 20h8" />
    </>
  ),
  battery: (
    <>
      <rect x="3.5" y="8" width="15" height="8" rx="1.6" />
      <path d="M18.5 10.5h2v3h-2" />
      <path d="M11 9.5 9 12.2h2.4L10.2 15" />
    </>
  ),
  audio: (
    <>
      <path d="M4 10v4h3l4 3V7L7 10H4Z" />
      <path d="M15 9.2a3.4 3.4 0 0 1 0 5.6M17.4 7.4a6 6 0 0 1 0 9.2" />
    </>
  ),
  health: (
    <>
      <path d="M12 19.2 5.8 13a3.6 3.6 0 0 1 5.1-5.1L12 9l1.1-1.1A3.6 3.6 0 0 1 18.2 13L12 19.2Z" />
      <path d="M7.5 12.2h2l1-1.8 1.6 3.4 1-1.6H16" />
    </>
  ),
  connectivity: (
    <>
      <path d="M4.8 10.2a10 10 0 0 1 14.4 0" />
      <path d="M7.4 13a6.4 6.4 0 0 1 9.2 0" />
      <path d="M10 15.7a2.8 2.8 0 0 1 4 0" />
      <circle cx="12" cy="18.2" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  design: (
    <>
      <rect x="6" y="3.5" width="12" height="17" rx="2.4" />
      <path d="M10 6.5h4" />
    </>
  ),
  memory: (
    <>
      <rect x="4" y="7" width="16" height="10" rx="1.6" />
      <path d="M8 7V5.5M12 7V5.5M16 7V5.5M8 17v1.5M12 17v1.5M16 17v1.5" />
    </>
  ),
  software: (
    <>
      <rect x="4" y="5" width="16" height="14" rx="2" />
      <path d="M8 10h8M8 14h5" />
    </>
  ),
  graphics: (
    <>
      <rect x="3.5" y="6" width="17" height="12" rx="1.8" />
      <path d="M7 14.5 10 11l2.4 2.4L15 11l2.5 3.5" />
    </>
  ),
  finishes: (
    <>
      <circle cx="8" cy="10" r="2.2" />
      <circle cx="14.5" cy="8.5" r="2.2" />
      <circle cx="12" cy="15" r="2.2" />
    </>
  ),
  location: (
    <>
      <path d="M12 21s6.4-5.1 6.4-10.1A6.4 6.4 0 0 0 5.6 10.9C5.6 15.9 12 21 12 21Z" />
      <circle cx="12" cy="10.7" r="2.15" />
    </>
  ),
  security: (
    <>
      <path d="M12 3.4 19.2 6v5.4c0 4.5-3 7.6-7.2 9.1-4.2-1.5-7.2-4.6-7.2-9.1V6L12 3.4Z" />
    </>
  ),
  pricing: (
    <>
      <path d="M3.7 12.3 12.1 3.9h6.4v6.4L10.1 18.7a1.7 1.7 0 0 1-2.4 0L3.7 14.7a1.7 1.7 0 0 1 0-2.4Z" />
      <circle cx="15.7" cy="8.3" r="1.05" />
    </>
  ),
  spark: (
    <>
      <path d="M12 3.5 13.2 8 18 9.2 13.2 10.4 12 15l-1.2-4.6L6 9.2 10.8 8 12 3.5Z" />
      <path d="M18.2 14.2 18.8 16l1.8.6-1.8.6-.6 1.8-.6-1.8-1.8-.6 1.8-.6.6-1.8Z" />
    </>
  ),
};

function FeatureIcon({ id }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width="18"
      height="18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {ICON_PATHS[id] ?? ICON_PATHS.spark}
    </svg>
  );
}

export function WhatsNew({ features, status }) {
  if (!features?.length) {
    return null;
  }

  const heading = status === "rumored" ? "What's expected to change" : "What's new";

  return (
    <section className="whats-new" aria-labelledby="whats-new-heading">
      <h3 id="whats-new-heading">{heading}</h3>
      <ul className="whats-new-grid" role="list">
        {features.map((feature) => (
          <li key={feature} className="whats-new-tile">
            <span className="whats-new-icon" aria-hidden="true">
              <FeatureIcon id={getFeatureIconId(feature)} />
            </span>
            <span className="whats-new-copy">{feature}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
