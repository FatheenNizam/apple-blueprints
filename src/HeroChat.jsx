import React, { useEffect, useState } from "react";
import { nextJoke } from "./jokes";

const CHARACTER_MS = 22;
const REPLY_PAUSE_MS = 500;
const READ_MS = 1200;

// Picked once per page load, so coming back to the homepage does not move the page around.
// Chosen when the homepage first shows, so visits to other pages do not use one up.
let joke;
let hasPlayed = false;

// The joke plays where the heading is, then fades into the heading (the children).
export function HeroChat({ children }) {
  joke ??= nextJoke();
  const [first, reply] = joke.map((text) => Array.from(text)); // keeps emoji whole
  const total = first.length + reply.length;
  const [skip] = useState(() => hasPlayed || window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [typed, setTyped] = useState(skip ? total : 0);
  const [done, setDone] = useState(skip);

  useEffect(() => {
    if (done) {
      hasPlayed = true;
      return undefined;
    }
    if (typed >= total) {
      const timer = setTimeout(() => setDone(true), READ_MS);
      return () => clearTimeout(timer);
    }
    const delay = typed === first.length ? REPLY_PAUSE_MS : CHARACTER_MS;
    const timer = setTimeout(() => setTyped(typed + 1), delay);
    return () => clearTimeout(timer);
  }, [done, typed, total, first.length]);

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
    <div className={`home-headline${done ? " is-done" : ""}`}>
      {children}
      <div className="home-chat">
        <p className="visually-hidden">
          A text message: “{joke[0]}” The reply: “{joke[1]}”
        </p>
        <div aria-hidden="true" className="home-chat-thread">
          {bubble("sent", first, Math.min(typed, first.length), true)}
          {bubble("reply", reply, Math.max(typed - first.length, 0), typed >= first.length)}
        </div>
      </div>
    </div>
  );
}
