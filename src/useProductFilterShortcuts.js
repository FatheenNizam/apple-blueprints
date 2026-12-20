import { useEffect } from "react";

function isTypingTarget(target) {
  if (!(target instanceof HTMLElement)) {
    return false;
  }

  const tagName = target.tagName;
  return tagName === "INPUT" || tagName === "TEXTAREA" || tagName === "SELECT" || target.isContentEditable;
}

function isModalOpen() {
  return Boolean(document.querySelector("#modal")?.firstChild);
}

export function useProductFilterShortcuts({
  query,
  setQuery,
  isSearchOpen,
  isFilterOpen,
  openSearch,
  closeSearch,
  closeFilters,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key;
      const modalOpen = isModalOpen();

      if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === "k") {
        event.preventDefault();
        if (!modalOpen) {
          openSearch();
        }
        return;
      }

      if (key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(event.target)) {
        if (modalOpen) {
          return;
        }

        event.preventDefault();
        openSearch();
        return;
      }

      if (key !== "Escape" || modalOpen) {
        return;
      }

      if (isFilterOpen) {
        event.preventDefault();
        closeFilters();
        return;
      }

      if (isSearchOpen) {
        event.preventDefault();
        closeSearch();
        return;
      }

      if (query) {
        event.preventDefault();
        setQuery("");
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeFilters, closeSearch, isFilterOpen, isSearchOpen, openSearch, query, setQuery]);
}
