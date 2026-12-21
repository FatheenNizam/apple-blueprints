import React from "react";
import { MonthCard } from "./MonthCard";
import { formatTimelineYearLabel, getTimelineYearHeadingId } from "./timelineYearJump";

export function YearCard({ months, year }) {
  const headingId = getTimelineYearHeadingId(year);

  return (
    <section className="year-card" aria-labelledby={headingId}>
      <h2 id={headingId} className="year-label-text">
        {formatTimelineYearLabel(year)}
      </h2>
      <div className="month-card-container">
        {months.map(({ name, products }) => (
          <MonthCard key={name ?? "unknown"} month={name} products={products} year={year} />
        ))}
      </div>
    </section>
  );
}
