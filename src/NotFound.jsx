import React from "react";
import { Link } from "react-router-dom";
import { BUYERS_GUIDE_PATH } from "./catalogView";

export function NotFound() {
  return (
    <div className="section not-found">
      <div className="not-found-card">
        <p className="not-found-kicker">404</p>
        <h2>Page not found</h2>
        <p>This page could not be found. The link may be outdated, or the address may have a typo.</p>
        <div className="not-found-actions">
          <Link className="not-found-link" to="/">
            Back to Timeline
          </Link>
          <Link className="not-found-link is-secondary" to={BUYERS_GUIDE_PATH}>
            Open Buyer's Guide
          </Link>
        </div>
      </div>
    </div>
  );
}
