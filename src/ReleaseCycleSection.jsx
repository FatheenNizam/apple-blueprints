import React, { useContext, useMemo } from "react";
import { Link } from "react-router-dom";
import { CatalogContext } from "./CatalogContext";
import { getProductReleaseCycle } from "./releaseCycle";
import { ReleaseTimeline } from "./ReleaseTimeline";

export function ReleaseCycleSection({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const cycle = useMemo(() => getProductReleaseCycle(product, catalogProducts), [product, catalogProducts]);

  if (!cycle) {
    return null;
  }

  const showTimeline = Boolean(cycle.timeline?.nodes?.length);
  const showTiming = Boolean(cycle.timingLabel) && cycle.kind !== "upcoming";

  return (
    <section className="release-cycle" aria-labelledby="release-cycle-heading">
      <div className="release-cycle-header">
        <h4 id="release-cycle-heading">Should you buy?</h4>
        <span className={`verdict-pill verdict-${cycle.verdict}`}>{cycle.verdictLabel}</span>
      </div>

      {showTimeline && <ReleaseTimeline timeline={cycle.timeline} verdict={cycle.verdict} />}

      {showTiming && <p className="release-cycle-progress-label">{cycle.timingLabel}</p>}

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
