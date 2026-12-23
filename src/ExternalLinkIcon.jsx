import React from "react";
import { ExternalLink } from "lucide-react";

export function ExternalLinkIcon({ className = "external-link-icon" }) {
  return <ExternalLink className={className} aria-hidden="true" focusable="false" />;
}
