// How long ago an article was published, for the What's New list.
// Articles carry a calendar date without a time, so this counts whole days from the reader's today.
const words = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });

export function formatRelativeDate(value, now = new Date()) {
  const published = Date.parse(value);
  if (Number.isNaN(published)) return "";
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  // A reader in an earlier time zone can see tomorrow's date.
  const days = Math.max(0, Math.round((today - published) / 864e5));
  let text;
  if (days < 7) text = words.format(-days, "day");
  else if (days < 30) text = words.format(-Math.floor(days / 7), "week");
  else if (days < 365) text = words.format(-Math.min(11, Math.floor(days / 30)), "month");
  else text = words.format(-Math.floor(days / 365), "year");
  return text[0].toUpperCase() + text.slice(1);
}
