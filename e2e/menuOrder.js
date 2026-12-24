import { readFileSync } from "node:fs";

// The menu order is editable content, so read it from the built catalog.
const catalog = JSON.parse(readFileSync(new URL("../public/catalog-data.json", import.meta.url), "utf8"));

export const MENU_ORDER = catalog.siteContent.fields.menuItems
  .filter((item) => item.fields.showInMenu !== false)
  .map((item) => item.fields.title);
