import React, { useEffect, useRef, useState } from "react";
import {
  YEAR_JUMP_DEFAULT_OFFSET,
  formatTimelineYearLabel,
  getActiveTimelineYear,
  getTimelineYearHeadingId,
  getYearJumpScrollOffset,
  readTimelineYearPositions,
  scrollToTimelineYear,
  shouldShowYearJumpBar,
} from "./timelineYearJump";

export function YearJumpBar({ years }) {
  const stickyRef = useRef(null);
  const sentinelRef = useRef(null);
  const pillsRef = useRef(null);
  const [isStuck, setIsStuck] = useState(false);
  const [activeYear, setActiveYear] = useState(years[0] ?? null);
  const [scrollOffset, setScrollOffset] = useState(YEAR_JUMP_DEFAULT_OFFSET);
  const showBar = shouldShowYearJumpBar(years);

  useEffect(() => {
    if (!years.includes(activeYear)) {
      setActiveYear(years[0] ?? null);
    }
  }, [years, activeYear]);

  useEffect(() => {
    if (!showBar) {
      document.documentElement.style.removeProperty("--year-jump-offset");
      return undefined;
    }

    const updateOffset = () => {
      const navbarBottom = document.getElementById("navbar")?.getBoundingClientRect().bottom ?? 0;
      const nextOffset = getYearJumpScrollOffset(stickyRef.current?.getBoundingClientRect().height, 20, navbarBottom);
      setScrollOffset(nextOffset);
      document.documentElement.style.setProperty("--year-jump-offset", `${nextOffset}px`);
    };

    updateOffset();
    window.addEventListener("resize", updateOffset);

    return () => {
      window.removeEventListener("resize", updateOffset);
      document.documentElement.style.removeProperty("--year-jump-offset");
    };
  }, [showBar, years]);

  useEffect(() => {
    if (!showBar) {
      setIsStuck(false);
      return undefined;
    }

    const sentinel = sentinelRef.current;
    if (!sentinel) {
      return undefined;
    }

    const navbarClearance = Math.ceil(document.getElementById("navbar")?.getBoundingClientRect().bottom ?? 0);
    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsStuck(!entry.isIntersecting);
      },
      { rootMargin: `-${navbarClearance}px 0px 0px 0px`, threshold: 1 },
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [showBar]);

  useEffect(() => {
    if (!showBar) {
      return undefined;
    }

    const updateActiveYear = () => {
      const nextYear = getActiveTimelineYear(readTimelineYearPositions(years), { scrollOffset });
      if (nextYear) {
        setActiveYear(nextYear);
      }
    };

    const headings = years.map((year) => document.getElementById(getTimelineYearHeadingId(year))).filter(Boolean);

    const observer = new IntersectionObserver(updateActiveYear, {
      rootMargin: `-${scrollOffset}px 0px -45% 0px`,
      threshold: [0, 0.25, 0.5, 1],
    });

    headings.forEach((heading) => observer.observe(heading));
    window.addEventListener("scroll", updateActiveYear, { passive: true });
    updateActiveYear();

    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateActiveYear);
    };
  }, [showBar, years, scrollOffset]);

  useEffect(() => {
    if (!showBar || !activeYear) {
      return;
    }

    const activePill = pillsRef.current?.querySelector(`[data-year="${activeYear}"]`);
    activePill?.scrollIntoView({ inline: "nearest", block: "nearest", behavior: "smooth" });
  }, [activeYear, showBar]);

  if (!showBar) {
    return null;
  }

  const handleJump = (year) => {
    setActiveYear(year);
    scrollToTimelineYear(year);
  };

  return (
    <>
      <div ref={sentinelRef} className="year-jump-sentinel" aria-hidden="true" />
      <div ref={stickyRef} className={`year-jump-sticky ${isStuck ? "is-stuck" : ""}`}>
        <nav className="section year-jump-bar" aria-label="Jump to year">
          <div ref={pillsRef} className="year-jump-pills">
            {years.map((year) => {
              const isActive = activeYear === year;

              return (
                <button
                  key={year}
                  type="button"
                  data-year={year}
                  className={`year-jump-pill ${isActive ? "is-selected" : ""}`}
                  aria-current={isActive ? "location" : undefined}
                  onClick={() => handleJump(year)}
                >
                  {formatTimelineYearLabel(year)}
                </button>
              );
            })}
          </div>
        </nav>
      </div>
    </>
  );
}
