import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function Modal({ onDismiss, children }) {
  const element = useRef(null);

  // At build time there is no page to attach to: the card is written out in place.
  const isServer = typeof document === "undefined";

  if (!element.current && !isServer) {
    element.current = document.createElement("div");
  }

  useLayoutEffect(() => {
    const parentNode = document.querySelector("#modal");
    const layer = element.current;
    // The copy written into the page at build time makes way for this one, without opening twice.
    const written = parentNode.querySelector("[data-prerendered]");
    if (written) {
      written.remove();
    }
    parentNode.appendChild(layer);
    parentNode.classList.add("is-open");

    return () => {
      layer.remove();
      if (!parentNode.childElementCount) parentNode.classList.remove("is-open");
    };
  }, []);

  const content = (
    <>
      <div
        className="overlay"
        onClick={() => {
          onDismiss();
        }}
      />
      {children}
    </>
  );

  return isServer ? content : createPortal(content, element.current);
}
