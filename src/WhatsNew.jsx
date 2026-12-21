import React from "react";
import { getFeatureCategory } from "./featureIcons";

export function WhatsNew({ features, status }) {
  if (!features?.length) {
    return null;
  }

  const heading = status === "rumored" ? "What's expected to change" : "What's new";

  return (
    <section className="whats-new" aria-labelledby="whats-new-heading">
      <h3 id="whats-new-heading">{heading}</h3>
      <ul className="whats-new-grid" role="list">
        {features.map((feature) => {
          const category = getFeatureCategory(feature);
          return (
            <li key={feature} className="whats-new-tile">
              <span className="whats-new-category">{category.label}</span>
              <span className="whats-new-copy">{feature}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
