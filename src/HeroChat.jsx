import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { nextJoke } from "./jokes";

const CHARACTER_MS = 22;
const REPLY_PAUSE_MS = 500;
const READ_MS = 1200;
// Wide screens have room for a bubble on each side of the heading (matches index.scss).
const BESIDE_HEADING = "(min-width: 1024px)";

// Picked once per page load, so coming back to the homepage does not move the page around.
// Chosen when the joke first shows, so visits to other pages do not use one up.
let joke;
let hasPlayed = false;

export function useJokeBesideHeading() {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(BESIDE_HEADING);
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia(BESIDE_HEADING).matches,
    // Read while pages are written at build time, where there is no screen.
    () => true,
  );
}

// A wrapped bubble is as wide as its allowance, not its text. Trim it to the longest line, like a phone does.
function fitToText(bubble) {
  bubble.style.width = "";
  const range = document.createRange();
  range.selectNodeContents(bubble);
  const lines = [...range.getClientRects()];
  if (lines.length === 0) return;
  const textWidth = Math.max(...lines.map((line) => line.right)) - Math.min(...lines.map((line) => line.left));
  const { paddingLeft, paddingRight, borderLeftWidth, borderRightWidth } = getComputedStyle(bubble);
  const edges = [paddingLeft, paddingRight, borderLeftWidth, borderRightWidth].reduce((sum, v) => sum + parseFloat(v), 0);
  bubble.style.width = `${Math.ceil(textWidth + edges) + 1}px`;
}

// Two text bubbles that type themselves once, starting when they are first on screen, then fade away.
export function HeroChat() {
  joke ??= nextJoke();
  const [first, reply] = joke.map((text) => Array.from(text)); // keeps emoji whole
  const total = first.length + reply.length;
  const [skip] = useState(() => hasPlayed || window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [typed, setTyped] = useState(skip ? total : 0);
  const [seen, setSeen] = useState(skip);
  const [gone, setGone] = useState(skip);
  const thread = useRef(null);

  useEffect(() => {
    const fit = () => [...(thread.current?.children ?? [])].forEach(fitToText);
    fit();
    // The web font arrives after the page and changes how wide the text is.
    document.fonts?.ready.then(fit);
    document.fonts?.addEventListener("loadingdone", fit);
    window.addEventListener("resize", fit);
    return () => {
      document.fonts?.removeEventListener("loadingdone", fit);
      window.removeEventListener("resize", fit);
    };
  }, []);

  useEffect(() => {
    if (seen) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setSeen(true);
    });
    // The bubbles, not the wrapper: beside the heading the wrapper has no box of its own.
    for (const bubble of thread.current.children) observer.observe(bubble);
    return () => observer.disconnect();
  }, [seen]);

  useEffect(() => {
    if (gone) {
      hasPlayed = true;
      return undefined;
    }
    if (!seen) return undefined;
    if (typed >= total) {
      const timer = setTimeout(() => setGone(true), READ_MS);
      return () => clearTimeout(timer);
    }
    const delay = typed === first.length ? REPLY_PAUSE_MS : CHARACTER_MS;
    const timer = setTimeout(() => setTyped(typed + 1), delay);
    return () => clearTimeout(timer);
  }, [seen, gone, typed, total, first.length]);

  // The untyped rest stays in place but hidden, so the bubbles never change size.
  const bubble = (side, letters, count, started) => (
    <p className={`home-chat-bubble is-${side}${started ? "" : " is-waiting"}`}>
      <span>{letters.slice(0, count).join("")}</span>
      <span className="home-chat-rest">{letters.slice(count).join("")}</span>
      {started && count === 0 && (
        <span className="home-chat-dots">
          <i />
          <i />
          <i />
        </span>
      )}
    </p>
  );

  return (
    <div className={`home-chat${gone ? " is-gone" : ""}`}>
      <p className="visually-hidden">
        A text message: “{joke[0]}” The reply: “{joke[1]}”
      </p>
      <div ref={thread} aria-hidden="true" className="home-chat-thread">
        {bubble("sent", first, Math.min(typed, first.length), true)}
        {bubble("reply", reply, Math.max(typed - first.length, 0), typed >= first.length)}
      </div>
    </div>
  );
}
