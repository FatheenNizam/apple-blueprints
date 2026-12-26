import React from "react";
import { Link } from "react-router-dom";

import { GUIDES, GUIDES_PATH } from "./guideData";

export function GuideLinks({ exclude }) {
  return (
    <ul className="guide-links">
      {GUIDES.filter((guide) => guide.slug !== exclude).map((guide) => (
        <li key={guide.slug}>
          <Link to={`${GUIDES_PATH}/${guide.slug}`}>{guide.linkLabel}</Link>
        </li>
      ))}
    </ul>
  );
}
