import React, { useContext, useMemo } from "react";
import { ChevronRight } from "lucide-react";
import { VerdictIcon } from "./VerdictIcon";
import { Link, useLocation } from "react-router-dom";
import { getProductDetailPath } from "./catalogView";
import { CatalogContext } from "./CatalogContext";
import { getProductReleaseCycle } from "./releaseCycle";
import { ReleaseTimeline } from "./ReleaseTimeline";
import {
  buildBuyerGuideSummary,
  getBuyerGuideHeading,
  shouldShowReleaseCycleCard,
} from "./productModal";

export function ReleaseCycleSection({ product }) {
  const catalogProducts = useContext(CatalogContext);
  const cycle = useMemo(() => getProductReleaseCycle(product, catalogProducts), [product, catalogProducts]);

  if (!shouldShowReleaseCycleCard(product) || !cycle) {
    return null;
  }

  const status = product?.fields?.status;
  const isOutlook = status === "rumored" || status === "announced";
  const showTimeline = Boolean(cycle.timeline?.nodes?.length);
  const heading = getBuyerGuideHeading(cycle, product);
  const summary = buildBuyerGuideSummary(cycle, product);

  return (
    <section className={`release-cycle verdict-${cycle.verdict}`} aria-labelledby="release-cycle-heading">
      <div className="release-cycle-intro">
        <h3 id="release-cycle-heading" className={`release-cycle-verdict verdict-${cycle.verdict}`}>
          <VerdictIcon verdict={cycle.verdict} />
          {heading}
        </h3>
        {summary.text && (
          <p className="release-cycle-summary">
            <CycleSummary summary={summary} />
          </p>
        )}
      </div>

      {showTimeline && <ReleaseTimeline timeline={cycle.timeline} verdict={isOutlook ? "upcoming" : cycle.verdict} />}

      {summary.upcoming && <NextUp upcoming={summary.upcoming} />}
    </section>
  );
}

function NextUp({ upcoming }) {
  const location = useLocation();
  // The timeline just above already shows the rumored or announced date.
  const { products } = upcoming;

  return (
    <div className="next-up">
      <p className="release-cycle-eyebrow">{products.length > 1 ? "Upcoming models" : "Upcoming model"}</p>
      <ul>
        {products.map((item) => (
          <li key={item.slug || item.name}>
            {item.slug ? (
              <Link to={getProductDetailPath(item.slug, location.pathname)}>
                <span>{item.name}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
            ) : (
              <span className="next-up-name">{item.name}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function CycleSummary({ summary }) {
  const location = useLocation();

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
      <Link to={getProductDetailPath(summary.linkProduct.slug, location.pathname)}>{summary.linkLabel}</Link>
      {after}
    </>
  );
}
