export const TIMELINE_LEGEND_STATUSES = ["released", "announced", "rumored"];

export function toggleLegendStatus(statuses, status) {
  if (statuses.length === 1 && statuses[0] === status) {
    return [];
  }

  return [status];
}
