// Each joke is a text and its reply. No model names, so they do not go out of date.
export const JOKES = [
  ["Just got the new iPhone!! 😍", "You know a newer one is coming, right?"],
  ["I finally upgraded my phone!", "Today? The new one comes out next week!"],
  ["Your dad bought me the latest iPhone 🥰", "Mom. It's the latest until Friday."],
  ["Treated myself to a new iPhone today", "Return it! A newer one is days away."],
  ["New MacBook day!! 💻", "Nooo. A faster one is coming next month."],
  ["Just ordered an iPad for school 📚", "Today?? A new iPad is almost here!"],
  ["Look at my new Apple Watch ⌚", "Cute. The new one comes out Friday."],
  ["Finally got new AirPods 🎧", "Return them! New ones are almost out."],
  ["I got a HomePod for the kitchen!", "Now?! A new one is about to drop."],
  ["I bought the Vision Pro", "Already? A better one is on the way."],
];

const SEEN_KEY = "apple-blueprints-seen-jokes";

// Picks a joke this browser has not seen yet. After all of them, it starts over.
export function nextJoke() {
  let seen = [];
  try {
    const saved = JSON.parse(window.localStorage.getItem(SEEN_KEY));
    if (Array.isArray(saved)) seen = saved;
  } catch {
    // Storage is blocked or damaged: any joke will do.
  }

  let unseen = JOKES.filter(([text]) => !seen.includes(text));
  if (unseen.length === 0) {
    // A new round never opens with the joke that closed the last one.
    unseen = JOKES.filter(([text]) => text !== seen.at(-1));
    seen = [];
  }
  const joke = unseen[Math.floor(Math.random() * unseen.length)];

  try {
    window.localStorage.setItem(SEEN_KEY, JSON.stringify([...seen, joke[0]]));
  } catch {
    // Without storage, a repeat is the only cost.
  }
  return joke;
}
