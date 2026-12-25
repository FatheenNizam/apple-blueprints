// Building a date formatter is slow on phones, so each style is built once and reused.
const formatters = new Map();

export function dateFormatter(options) {
  const key = JSON.stringify(options);
  let formatter = formatters.get(key);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", options);
    formatters.set(key, formatter);
  }
  return formatter;
}
