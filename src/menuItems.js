// The menu is managed in Contentful (Site content > menuItems): names, order and "Show in menu".
// The built-in list is only used when Contentful provides no usable items.
export function getMenuItems(menuItems, fallback) {
  const fromContent = (menuItems ?? [])
    .map((item) => {
      const { title, url, showInMenu } = item?.fields ?? {};
      const name = String(title ?? "").trim();
      const raw = String(url ?? "").trim();
      // The timeline used to live at "/", which is now the landing page. An entry called "Home" still points there.
      const href = raw === "/" && name.toLowerCase() !== "home" ? "/timeline" : raw;
      return name && href ? { title: name, url: href, hidden: showInMenu === false } : null;
    })
    .filter(Boolean);

  if (fromContent.length === 0) {
    return fallback;
  }

  return fromContent.filter((item) => !item.hidden).map(({ title, url }) => ({ title, url }));
}
