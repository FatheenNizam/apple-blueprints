// Merges the short-lived Amazon feed into the deals snapshot. Stale or expired prices are never shown.
const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function freshAmazonDeals(feed, now = Date.now()) {
  return (feed?.deals ?? []).filter(
    (deal) =>
      deal.retailerId === "amazon-us" &&
      now - Date.parse(deal.verifiedAt) < MAX_AGE_MS &&
      Date.parse(deal.expiresAt) > now,
  );
}

export async function withAmazonDeals(snapshot, feedUrl, fetchImpl = fetch) {
  if (!feedUrl) return snapshot;
  try {
    const response = await fetchImpl(feedUrl, { cache: "no-cache", signal: AbortSignal.timeout?.(4000) });
    if (!response.ok) return snapshot;
    const deals = freshAmazonDeals(await response.json());
    return deals.length ? { ...snapshot, deals: [...snapshot.deals, ...deals] } : snapshot;
  } catch {
    return snapshot;
  }
}
