import React from "react";
import { Link } from "react-router-dom";
import { ProductLineIcon } from "./ProductLineIcon";
import { ReleaseTimeline } from "./ReleaseTimeline";

export function BuyGuide({ groups }) {
  if (!groups?.length) {
    return null;
  }

  return (
    <div id="buy-guide" className="section buy-guide">
      <div className="buy-guide-intro">
        <h2>Buy Guide</h2>
        <p>See what's good to buy today and what's worth waiting for.</p>
      </div>
      {groups.map((group) => (
        <section key={group.id} className="buy-guide-group" aria-labelledby={`buy-guide-${group.id}`}>
          <h3 id={`buy-guide-${group.id}`} className="buy-guide-group-title">
            <ProductLineIcon productLine={group.iconProductLine} />
            {group.label}
          </h3>
          <ul className="buy-guide-list">
            {group.subLines.map((cycle) => (
              <li key={cycle.productLine}>
                <BuyGuideRow cycle={cycle} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function BuyGuideRow({ cycle }) {
  const latest = cycle.latestProduct;

  return (
    <Link to={`/product/${latest.slug}`} className="buy-guide-row">
      <div className="buy-guide-row-main">
        <div className="buy-guide-row-copy">
          <p className="buy-guide-model">{latest.name}</p>
          <p className="buy-guide-subline">{cycle.productLine}</p>
        </div>
        <span className={`verdict-pill verdict-${cycle.verdict}`}>{cycle.verdictLabel}</span>
      </div>
      {cycle.timeline && <ReleaseTimeline timeline={cycle.timeline} verdict={cycle.verdict} compact />}
      {cycle.footerLabel && <p className="buy-guide-footer">{cycle.footerLabel}</p>}
    </Link>
  );
}
