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
  isFilterOpen,
  searchInputRef,
  focusSearch,
  closeFilters,
}) {
  useEffect(() => {
    const handleKeyDown = (event) => {
      const key = event.key;
      const modalOpen = isModalOpen();

      if ((event.metaKey || event.ctrlKey) && key.toLowerCase() === "k") {
        event.preventDefault();
        if (!modalOpen) {
          focusSearch();
        }
        return;
      }

      if (key === "/" && !event.metaKey && !event.ctrlKey && !event.altKey && !isTypingTarget(event.target)) {
        if (modalOpen) {
          return;
        }

        event.preventDefault();
        focusSearch();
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

      const searchIsFocused = document.activeElement === searchInputRef.current;

      if (query) {
        event.preventDefault();
        setQuery("");
        if (searchIsFocused) {
          searchInputRef.current?.focus();
        }
        return;
      }

      if (searchIsFocused) {
        event.preventDefault();
        searchInputRef.current?.blur();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [closeFilters, focusSearch, isFilterOpen, query, searchInputRef, setQuery]);
}
