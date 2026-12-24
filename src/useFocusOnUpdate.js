import { useRef, useEffect } from "react";

export function useFocusOnUpdate() {
  const ref = useRef(null);

  useEffect(() => {
    const element = ref.current;
    const previousOverflow = document.body.style.overflow;

    if (element) {
      document.body.style.overflow = "hidden";

      const focusTimeout = setTimeout(() => {
        if (element.focus) {
          element.focus({ preventScroll: true });
        }
      }, 0);

      return () => {
        clearTimeout(focusTimeout);
        document.body.style.overflow = previousOverflow;
      };
    }
  }, [ref]);

  return ref;
}
