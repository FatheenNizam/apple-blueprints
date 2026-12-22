import React from "react";

export function ExternalLinkIcon({ className = "external-link-icon" }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d="M15 4.5h4.5V9" />
      <path d="M10.5 13.5 19.5 4.5" />
      <path d="M19.5 13.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V6A1.5 1.5 0 0 1 6 4.5h4.5" />
    </svg>
  );
}
