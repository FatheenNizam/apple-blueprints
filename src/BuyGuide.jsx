import React from "react";
import { Link } from "react-router-dom";
import { ProductLineIcon } from "./ProductLineIcon";
import { formatDayCount } from "./releaseCycle";

export function BuyGuide({ groups }) {
  if (!groups?.length) {
    return null;
  }

  return (
    <div id="buy-guide" className="section buy-guide">
      <div className="buy-guide-intro">
        <h2>Buy Guide</h2>
        <p>Current buy or wait guidance for each product line, based on release history in the catalog.</p>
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
  const successor = cycle.upcomingSuccessor;
  const cycleLabel =
    cycle.typicalCycleDays == null
      ? `${formatDayCount(cycle.daysSinceRelease)} since release`
      : `${formatDayCount(cycle.daysSinceRelease)} since release, typical cycle ${formatDayCount(cycle.typicalCycleDays)}`;

  return (
    <Link to={`/product/${latest.slug}`} className="buy-guide-row">
      <div className="buy-guide-row-main">
        <div className="buy-guide-row-copy">
          <p className="buy-guide-subline">{cycle.productLine}</p>
          <p className="buy-guide-model">{latest.name}</p>
          <p className="buy-guide-meta">{cycleLabel}</p>
          {successor && (
            <p className="buy-guide-successor">
              Next: {successor.products.map((product) => product.name).join(" and ")}
              {successor.status === "announced" ? ", announced" : ", rumored"}
              {successor.estimatedDateLabel ? ` for ${successor.estimatedDateLabel}` : ""}
            </p>
          )}
        </div>
        <span className={`verdict-pill verdict-${cycle.verdict}`}>{cycle.verdictLabel}</span>
      </div>
      {cycle.progress?.percent != null && (
        <div className="release-cycle-progress-track buy-guide-progress" aria-hidden="true">
          <div
            className={`release-cycle-progress-fill verdict-${cycle.verdict}`}
            style={{ width: `${cycle.progress.percent}%` }}
          />
        </div>
      )}
    </Link>
  );
}
