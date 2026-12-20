import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { formatDayCount, getProductReleaseCycle } from "./releaseCycle";

export function ReleaseCycleSection({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const cycle = useMemo(() => getProductReleaseCycle(product, catalogProducts), [product, catalogProducts]);

  if (!cycle) {
    return null;
  }

  const progressLabel = getProgressLabel(cycle);
  const showProgress = cycle.kind === "current" && cycle.daysSinceRelease != null;

  return (
    <section className="release-cycle" aria-labelledby="release-cycle-heading">
      <div className="release-cycle-header">
        <h4 id="release-cycle-heading">Release Cycle</h4>
        <span className={`verdict-pill verdict-${cycle.verdict}`}>{cycle.verdictLabel}</span>
      </div>

      {showProgress && (
        <div className="release-cycle-progress">
          {cycle.progress?.percent != null && (
            <div
              className="release-cycle-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={cycle.typicalCycleDays}
              aria-valuenow={Math.min(cycle.daysSinceRelease, cycle.typicalCycleDays)}
              aria-label={progressLabel}
            >
              <div
                className={`release-cycle-progress-fill verdict-${cycle.verdict}`}
                style={{ width: `${cycle.progress.percent}%` }}
              />
            </div>
          )}
          <p className="release-cycle-progress-label">{progressLabel}</p>
        </div>
      )}

      <p className="release-cycle-summary">
        <CycleSummary summary={cycle.summary} />
      </p>
    </section>
  );
}

function CycleSummary({ summary }) {
  if (!summary?.text) {
    return null;
  }

  if (!summary.linkProduct?.slug || !summary.linkLabel || !summary.text.includes(summary.linkLabel)) {
    return summary.text;
  }

  const [before, after] = summary.text.split(summary.linkLabel);
  return (
    <>
      {before}
      <Link to={`/product/${summary.linkProduct.slug}`}>{summary.linkLabel}</Link>
      {after}
    </>
  );
}

function getProgressLabel(cycle) {
  const daysLabel = formatDayCount(cycle.daysSinceRelease);
  if (cycle.typicalCycleDays == null) {
    return `${daysLabel} since release. Typical cycle unavailable.`;
  }

  return `${daysLabel} since release, typical cycle ${formatDayCount(cycle.typicalCycleDays)}.`;
}
