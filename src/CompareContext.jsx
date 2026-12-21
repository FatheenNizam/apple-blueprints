import { createContext } from "react";

export const CompareContext = createContext({
  isOpen: false,
  leftSlug: null,
  rightSlug: null,
  openCompare: () => {},
  closeCompare: () => {},
  setCompareProduct: () => {},
  swapCompareProducts: () => {},
});
