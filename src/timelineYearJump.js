export const YEAR_JUMP_MIN_YEARS = 2;
export const YEAR_JUMP_DEFAULT_OFFSET = 76;
export const YEAR_JUMP_ACTIVE_TOLERANCE = 8;

export function getTimelineYearHeadingId(year) {
  return `timeline-year-${year}`;
}

export function formatTimelineYearLabel(year) {
  return year === "unknown" ? "No date yet" : String(year);
}

export function getVisibleTimelineYears(filteredYears, filteredUnknownProducts = []) {
  const years = (filteredYears ?? []).map((year) => String(year.yearName));

  if ((filteredUnknownProducts ?? []).length > 0) {
    years.push("unknown");
  }

  return years;
}

export function shouldShowYearJumpBar(years, catalogView = "timeline") {
  return catalogView === "timeline" && (years?.length ?? 0) >= YEAR_JUMP_MIN_YEARS;
}

export function getYearJumpScrollOffset(barHeight, extraGap = 20, leadingOffset = 0) {
  const height = Number(barHeight);
  const lead = Number(leadingOffset);
  const leadPx = Number.isFinite(lead) && lead > 0 ? Math.ceil(lead) : 0;

  if (!Number.isFinite(height) || height <= 0) {
    return YEAR_JUMP_DEFAULT_OFFSET + leadPx;
  }

  return Math.ceil(height + extraGap + leadPx);
}

export function getActiveTimelineYear(
  yearPositions,
  { scrollOffset = YEAR_JUMP_DEFAULT_OFFSET, tolerance = YEAR_JUMP_ACTIVE_TOLERANCE } = {},
) {
  if (!yearPositions?.length) {
    return null;
  }

  let activeYear = yearPositions[0].year;
  const activationLine = scrollOffset + tolerance;

  for (const position of yearPositions) {
    if (position.top <= activationLine) {
      activeYear = position.year;
    } else {
      break;
    }
  }

  return activeYear;
}

export function getPrefersReducedMotion(mediaQueryList) {
  if (mediaQueryList) {
    return Boolean(mediaQueryList.matches);
  }

  if (typeof globalThis.matchMedia !== "function") {
    return false;
  }

  return globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function scrollToTimelineYear(year, options = {}) {
  const doc = options.document ?? globalThis.document;
  const heading = doc?.getElementById?.(getTimelineYearHeadingId(year));

  if (!heading?.scrollIntoView) {
    return false;
  }

  const reduceMotion = options.reduceMotion ?? getPrefersReducedMotion(options.mediaQueryList);
  heading.scrollIntoView({
    behavior: options.behavior ?? (reduceMotion ? "auto" : "smooth"),
    block: "start",
  });

  return true;
}

export function readTimelineYearPositions(years, doc = globalThis.document) {
  return (years ?? [])
    .map((year) => {
      const heading = doc?.getElementById?.(getTimelineYearHeadingId(year));
      if (!heading?.getBoundingClientRect) {
        return null;
      }

      return {
        year,
        top: heading.getBoundingClientRect().top,
      };
    })
    .filter(Boolean);
}
