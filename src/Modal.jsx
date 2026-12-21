import React, { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function Modal({ onDismiss, children }) {
  const element = useRef(null);

  if (!element.current) {
    element.current = document.createElement("div");
  }

  useLayoutEffect(() => {
    const parentNode = document.querySelector("#modal");
    parentNode.appendChild(element.current);

    return () => element.current.remove();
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
