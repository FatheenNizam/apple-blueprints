import React, { useContext, useMemo } from "react";
import { ChevronRight, ShoppingBag } from "lucide-react";
import { VerdictIcon } from "./VerdictIcon";
import { Link, useLocation } from "react-router-dom";
import { getProductDetailPath } from "./catalogView";
import { CatalogContext } from "./CatalogContext";
import { getProductReleaseCycle } from "./releaseCycle";
import { ReleaseTimeline } from "./ReleaseTimeline";
import {
  formatProductElapsedDuration,
  formatProductHeroDate,
  getBuyerGuideHeading,
  getBuyerGuideRelated,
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
  const related = getBuyerGuideRelated(cycle, product);
  // The icon follows the verdict; keeping it with the last word stops it wrapping onto a line of its own.
  const lastSpace = heading.lastIndexOf(" ") + 1;
  const rightEyebrow = isOutlook ? "Expected" : "Time since release";
  const rightValue = isOutlook ? formatProductHeroDate(product) : formatProductElapsedDuration(product, cycle);

  return (
    <section className={`release-cycle verdict-${cycle.verdict}`} aria-labelledby="release-cycle-heading">
      <div className="release-cycle-header">
        <div className="release-cycle-heading">
          <p className="release-cycle-eyebrow">
            <ShoppingBag aria-hidden="true" focusable="false" />
            {isOutlook ? "Release outlook" : "Buyer's Guide"}
          </p>
          <h3 id="release-cycle-heading" className={`release-cycle-verdict verdict-${cycle.verdict}`}>
            {heading.slice(0, lastSpace)}
            <span className="release-cycle-verdict-end">
              {heading.slice(lastSpace)}
              <VerdictIcon verdict={cycle.verdict} />
            </span>
          </h3>
        </div>
        {rightValue && (
          <div className="release-cycle-metric">
            <p className="release-cycle-eyebrow">{rightEyebrow}</p>
            <p className="release-cycle-metric-value">{rightValue}</p>
          </div>
        )}
      </div>
      {showTimeline && <ReleaseTimeline timeline={cycle.timeline} verdict={isOutlook ? "upcoming" : cycle.verdict} />}

      {related && <RelatedModels related={related} />}
    </section>
  );
}

function RelatedModels({ related }) {
  const location = useLocation();

  return (
    <div className="next-up">
      <p className="release-cycle-eyebrow">{related.label}</p>
      <ul>
        {related.products.map((item) => (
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
