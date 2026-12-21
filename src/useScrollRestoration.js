import { useLayoutEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { applyScrollRestoration, getScrollRestorationAction } from "./scrollRestoration";

export function useScrollRestoration() {
  const location = useLocation();
  const previousLocationRef = useRef(null);

  useLayoutEffect(() => {
    if (typeof history !== "undefined" && "scrollRestoration" in history) {
      history.scrollRestoration = "manual";
    }
  }, []);

  useLayoutEffect(() => {
    const previousLocation = previousLocationRef.current;
    previousLocationRef.current = {
      pathname: location.pathname,
      hash: location.hash,
      search: location.search,
    };

    const action = getScrollRestorationAction(previousLocation, location);
    return applyScrollRestoration(action, { hash: location.hash });
  }, [location.pathname, location.hash, location.search]);
}
