export const PRODUCT_LINE_GROUPS = [
  {
    id: "iphone",
    label: "iPhone",
    iconProductLine: "iPhone",
    subLines: ["iPhone", "iPhone Air", "iPhone Pro", "iPhone e", "iPhone SE", "iPhone Duo"],
  },
  {
    id: "mac",
    label: "Mac",
    iconProductLine: "MacBook Air",
    subLines: ["MacBook Air", "MacBook Pro", "MacBook Neo", "MacBook", "iMac", "Mac mini", "Mac Studio", "Mac Pro"],
  },
  {
    id: "ipad",
    label: "iPad",
    iconProductLine: "iPad",
    subLines: [
      "iPad",
      "iPad Air",
      "iPad Pro",
      "iPad mini",
      "Apple Pencil",
      "Apple Pencil Pro",
      "Magic Keyboard",
      "Magic Keyboard Folio",
      "Magic Keyboard for iPad Air",
      "Magic Keyboard for iPad Pro",
    ],
  },
  {
    id: "watch",
    label: "Apple Watch",
    iconProductLine: "Apple Watch Series",
    subLines: ["Apple Watch Series", "Apple Watch SE", "Apple Watch Ultra", "Apple Watch"],
  },
  {
    id: "airpods",
    label: "AirPods",
    iconProductLine: "AirPods",
    subLines: ["AirPods", "AirPods Pro", "AirPods Max"],
  },
  {
    id: "vision",
    label: "Vision",
    iconProductLine: "Apple Vision Pro",
    subLines: ["Apple Vision Pro", "Vision Pro", "Apple Glasses"],
  },
  {
    id: "home",
    label: "Home",
    iconProductLine: "HomePod",
    subLines: ["HomePod", "HomePod mini", "Apple HomeView", "Apple TV 4K", "Apple TV HD", "Siri Remote"],
  },
  {
    id: "displays",
    label: "Displays",
    iconProductLine: "Studio Display",
    subLines: ["Studio Display", "Studio Display XDR"],
  },
  {
    id: "accessories",
    label: "Accessories",
    iconProductLine: "Magic Mouse",
    subLines: [
      "AirTag",
      "Charging",
      "MagSafe Duo Charger",
      "MagSafe Battery Pack",
      "iPhone Air MagSafe Battery",
      "Accessory",
      "Magic Mouse",
      "Magic Trackpad",
    ],
  },
];

const SUB_LINE_TO_GROUP = new Map(
  PRODUCT_LINE_GROUPS.flatMap((group) => group.subLines.map((subLine) => [subLine, group])),
);

export function getEffectiveProductLine(product) {
  const line = product?.fields?.productLine;
  const name = product?.fields?.productName || "";

  if (/\bApple Glasses\b/i.test(name)) {
    return "Apple Glasses";
  }

  if (/\biPhone Duo\b/i.test(name)) {
    return "iPhone Duo";
  }

  if (/\bApple HomeView\b/i.test(name)) {
    return "Apple HomeView";
  }

  if (/\bHomePod mini\b/i.test(name)) {
    return "HomePod mini";
  }

  if (/\bSiri Remote\b/i.test(name)) {
    return "Siri Remote";
  }

  if (/\bStudio Display XDR\b/i.test(name)) {
    return "Studio Display XDR";
  }

  if (/\bApple Pencil Pro\b/i.test(name)) {
    return "Apple Pencil Pro";
  }

  if (/\bMagic Keyboard Folio\b/i.test(name)) {
    return "Magic Keyboard Folio";
  }

  if (/\bMagic Keyboard for iPad Air\b/i.test(name)) {
    return "Magic Keyboard for iPad Air";
  }

  if (/\bMagSafe Duo\b/i.test(name)) {
    return "MagSafe Duo Charger";
  }

  if (/\bMagSafe Battery Pack\b/i.test(name)) {
    return "MagSafe Battery Pack";
  }

  if (/\biPhone Air MagSafe Battery\b/i.test(name)) {
    return "iPhone Air MagSafe Battery";
  }

  return line;
}

export function getProductLineGroup(productLine) {
  return SUB_LINE_TO_GROUP.get(productLine) ?? null;
}

export function getMainProductLineLabel(productLine) {
  return getProductLineGroup(productLine)?.label ?? productLine;
}

export function getCatalogProductLineGroups(productLines) {
  const presentLines = new Set(productLines ?? []);
  const groupedLines = new Set();

  const groups = PRODUCT_LINE_GROUPS.map((group) => {
    const subLines = group.subLines.filter((subLine) => presentLines.has(subLine));
    subLines.forEach((subLine) => groupedLines.add(subLine));
    return { ...group, subLines };
  }).filter((group) => group.subLines.length > 0);

  const ungroupedLines = [...presentLines].filter((line) => !groupedLines.has(line)).sort((a, b) => a.localeCompare(b));

  if (ungroupedLines.length > 0) {
    groups.push({
      id: "other",
      label: "Other",
      iconProductLine: "Accessory",
      subLines: ungroupedLines,
    });
  }

  return groups;
}

export function getSelectedSubLinesForGroup(group, selectedProductLines) {
  return group.subLines.filter((subLine) => selectedProductLines.includes(subLine));
}

export function isMainProductLineSelected(group, selectedProductLines) {
  return group.subLines.length > 0 && group.subLines.every((subLine) => selectedProductLines.includes(subLine));
}

export function isMainProductLinePartial(group, selectedProductLines) {
  const selectedCount = getSelectedSubLinesForGroup(group, selectedProductLines).length;
  return selectedCount > 0 && selectedCount < group.subLines.length;
}

export function toggleMainProductLine(group, selectedProductLines) {
  if (isMainProductLineSelected(group, selectedProductLines)) {
    return selectedProductLines.filter((line) => !group.subLines.includes(line));
  }

  return [...new Set([...selectedProductLines, ...group.subLines])];
}

export function selectProductSubLine(group, subLine, selectedProductLines) {
  const otherSelectedLines = selectedProductLines.filter((line) => !group.subLines.includes(line));
  const selectedSubLines = getSelectedSubLinesForGroup(group, selectedProductLines);

  if (isMainProductLineSelected(group, selectedProductLines)) {
    return [...otherSelectedLines, subLine];
  }

  if (selectedSubLines.includes(subLine)) {
    return selectedProductLines.filter((line) => line !== subLine);
  }

  return [...selectedProductLines, subLine];
}

export function getProductLineFilterChips(selectedProductLines, catalogGroups) {
  const chips = [];
  const accountedLines = new Set();

  catalogGroups.forEach((group) => {
    const selectedSubLines = getSelectedSubLinesForGroup(group, selectedProductLines);
    if (selectedSubLines.length === 0) {
      return;
    }

    if (selectedSubLines.length === group.subLines.length) {
      chips.push({
        id: `main-${group.id}`,
        type: "productLineGroup",
        values: group.subLines,
        label: group.label,
      });
      selectedSubLines.forEach((line) => accountedLines.add(line));
      return;
    }

    selectedSubLines.forEach((subLine) => {
      chips.push({
        id: `line-${subLine}`,
        type: "productLines",
        value: subLine,
        label: group.subLines.length > 1 ? `${group.label} > ${subLine}` : group.label,
      });
      accountedLines.add(subLine);
    });
  });

  selectedProductLines
    .filter((line) => !accountedLines.has(line))
    .forEach((line) => {
      chips.push({
        id: `line-${line}`,
        type: "productLines",
        value: line,
        label: line,
      });
    });

  return chips;
}
