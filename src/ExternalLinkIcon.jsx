import React from "react";
import { ExternalLink } from "lucide-react";

export function ExternalLinkIcon({ className = "external-link-icon" }) {
  return <ExternalLink className={className} aria-hidden="true" focusable="false" />;
}

// The last word and the icon stay together, so the icon never wraps or floats on its own.
export function TextWithExternalIcon({ text, textClassName }) {
  const words = String(text ?? "").trim().split(/\s+/);
  const last = words.pop();

  return (
    <span className="link-with-icon">
      {words.length > 0 && <span className={textClassName}>{words.join(" ")} </span>}
      <span className="link-tail">
        <span className={textClassName}>{last}</span>
        <ExternalLinkIcon />
      </span>
    </span>
  );
}
