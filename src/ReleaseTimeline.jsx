import React from "react";

export function ReleaseTimeline({ timeline, verdict, compact = false }) {
  if (!timeline?.nodes?.length) {
    return null;
  }

  const fillPercent = timeline.fillPercent ?? timeline.todayPercent ?? 0;
  const nextNode = timeline.nodes.find((node) => node.style === "hollow");
  const dashedStart = nextNode ? Math.min(fillPercent, nextNode.percent) : fillPercent;
  const dashedWidth = nextNode ? Math.max(0, nextNode.percent - dashedStart) : 0;

  return (
    <div
      className={`release-timeline ${compact ? "is-compact" : ""}`}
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
            className={`release-timeline-node is-${node.style} ${alignClass(node, timeline.nodes)}`}
            style={{ left: `${node.percent}%` }}
          >
            <span className={`release-timeline-dot verdict-${verdict}`} />
            {node.style === "today" && <span className="release-timeline-today-tick" />}
            {!(compact && node.style === "today" && isCrowded(node, timeline.nodes)) && (
              <span className="release-timeline-label">
                <span className="release-timeline-date">{node.dateLabel}</span>
                {!compact && node.caption && node.caption !== node.dateLabel && (
                  <span className="release-timeline-caption">{node.caption}</span>
                )}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function isCrowded(node, nodes) {
  return nodes.some((other) => other.id !== node.id && Math.abs(other.percent - node.percent) < 24);
}

function alignClass(node, nodes) {
  const endNode = nodes.find((item) => item.role === "end") ?? nodes[nodes.length - 1];
  const nearEnd = node.style === "today" && endNode && endNode.id !== node.id && endNode.percent - node.percent < 22;

  if (nearEnd) {
    return "is-align-end is-near-end";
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
