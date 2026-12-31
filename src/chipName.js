const CHIP = /^[MAS]\d+( (Pro|Max|Ultra))?$/;

// "MacBook Pro 14-inch (M3 / M3 Pro / M3 Max)" -> name plus a list of chips. Anything else in brackets
// ("3rd generation", "USB-C") stays in the name, and so does a chip that describes another device ("for iPad Pro (M4)").
export function splitChipName(productName = "") {
  const match = productName.match(/^(.*?)\s*\(([^()]+)\)$/);
  const chips = match ? match[2].split("/").map((part) => part.trim()) : [];
  if (!match || / for /.test(match[1]) || !chips.every((chip) => CHIP.test(chip))) {
    return { name: productName, chips: [] };
  }
  return { name: match[1], chips };
}
