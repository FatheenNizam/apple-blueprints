import React, { useLayoutEffect, useRef, useState } from "react";

export function ReleaseTimeline({ timeline, verdict, compact = false }) {
  const rootRef = useRef(null);
  const [staggeredIds, setStaggeredIds] = useState([]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root || !timeline?.nodes?.length) {
      setStaggeredIds([]);
      return undefined;
    }

    const measure = () => {
      const labels = [...root.querySelectorAll(".release-timeline-node")]
        .map((node) => ({
          id: node.getAttribute("data-node-id"),
          label: node.querySelector(".release-timeline-label:not(.is-today-label)"),
        }))
        .filter((entry) => entry.id && entry.label);

      labels.forEach(({ label }) => label.classList.remove("is-staggered"));

      const nextStaggered = [];
      for (let index = 1; index < labels.length; index += 1) {
        const previous = labels[index - 1].label.getBoundingClientRect();
        const current = labels[index].label.getBoundingClientRect();
        const overlaps =
          current.left < previous.right + 6 &&
          current.right > previous.left - 6 &&
          current.top < previous.bottom + 2 &&
          current.bottom > previous.top - 2;
        if (overlaps) {
          nextStaggered.push(labels[index].id);
        }
      }

      labels.forEach(({ id, label }) => {
        label.classList.toggle("is-staggered", nextStaggered.includes(id));
      });

      setStaggeredIds((current) =>
        current.length === nextStaggered.length && current.every((id, index) => id === nextStaggered[index])
          ? current
          : nextStaggered,
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(root);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [timeline, compact]);

  if (!timeline?.nodes?.length) {
    return null;
  }

  const fillPercent = timeline.fillPercent ?? timeline.todayPercent ?? 0;
  const nextNode = timeline.nodes.find((node) => node.style === "hollow");
  const dashedStart = nextNode ? Math.min(fillPercent, nextNode.percent) : fillPercent;
  const dashedWidth = nextNode ? Math.max(0, nextNode.percent - dashedStart) : 0;
  const hasStaggeredLabels = staggeredIds.length > 0;

  return (
    <div
      ref={rootRef}
      className={`release-timeline ${compact ? "is-compact" : ""} ${hasStaggeredLabels ? "has-staggered-labels" : ""}`}
      role="img"
      aria-label={buildTimelineLabel(timeline)}
    >
      <div className="release-timeline-track">
        <div className={`release-timeline-fill verdict-${verdict}`} style={{ width: `${fillPercent}%` }} />
        {dashedWidth > 0 && (
          <div className="release-timeline-dash" style={{ left: `${dashedStart}%`, width: `${dashedWidth}%` }} />
        )}
        {timeline.nodes.map((node) => (
          <div
            key={node.id}
            data-node-id={node.id}
            className={`release-timeline-node is-${node.style} ${alignClass(node)}`}
            style={{ left: `${node.percent}%` }}
          >
            <span className={`release-timeline-dot verdict-${verdict}`} />
            {node.style === "today" && <span className="release-timeline-today-tick" />}
            <span
              className={`release-timeline-label ${node.style === "today" ? "is-today-label" : ""} ${
                staggeredIds.includes(node.id) ? "is-staggered" : ""
              }`}
            >
              <span className="release-timeline-date">{node.style === "today" ? "Today" : node.dateLabel}</span>
              {!compact && node.style !== "today" && node.caption && node.caption !== node.dateLabel && (
                <span className="release-timeline-caption">{node.caption}</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function alignClass(node) {
  if (node.style === "today") {
    if (node.percent < 12) {
      return "is-align-start";
    }
    if (node.percent > 88) {
      return "is-align-end";
    }
    return "is-align-center";
  }

  if (node.percent <= 12 || node.role === "start") {
    return "is-align-start";
  }
  if (node.percent >= 88 || node.role === "end") {
    return "is-align-end";
  }
  return "is-align-center";
}

function buildTimelineLabel(timeline) {
  return timeline.nodes.map((node) => [node.caption, node.dateLabel, node.detail].filter(Boolean).join(" ")).join(", ");
}
