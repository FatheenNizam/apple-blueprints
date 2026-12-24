import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function Modal({ onDismiss, children }) {
  const element = useRef(null);

  if (!element.current) {
    element.current = document.createElement("div");
  }

  useLayoutEffect(() => {
    const parentNode = document.querySelector("#modal");
    const layer = element.current;
    parentNode.appendChild(layer);
    parentNode.classList.add("is-open");

    return () => {
      layer.remove();
      if (!parentNode.childElementCount) parentNode.classList.remove("is-open");
    };
  }, []);

  return createPortal(
    <>
      <div
        className="overlay"
        onClick={() => {
          onDismiss();
        }}
      />
      {children}
    </>,
    element.current,
  );
}
