// Product images are marked lazy, which leaves them to load only as they scroll into view.
// This starts each one well before that, and marks it while it loads so it can fade in.
const AHEAD = "800px 0px";

// A sideways-scrolling row hides most of its images from the observer, so watch the whole row.
function watchTarget(img) {
  for (let node = img.parentElement; node && node !== document.body; node = node.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(node).overflowX)) {
      return node;
    }
  }
  return img;
}

export function showLoading(img) {
  if (img.complete) {
    return;
  }
  img.classList.add("is-loading");
  const done = (event) => {
    img.removeEventListener("load", done);
    img.removeEventListener("error", done);
    img.classList.remove("is-loading");
    img.classList.toggle("is-loaded", event.type === "load");
  };
  img.addEventListener("load", done);
  img.addEventListener("error", done);
}

export function watchImages(root) {
  if (!root || !("IntersectionObserver" in window)) {
    return;
  }
  const waiting = new Map();
  const nearby = new IntersectionObserver(
    (entries) => {
      entries.forEach(({ target, isIntersecting }) => {
        if (!isIntersecting) {
          return;
        }
        waiting.get(target)?.forEach((img) => {
          img.loading = "eager";
        });
        waiting.delete(target);
        nearby.unobserve(target);
      });
    },
    { rootMargin: AHEAD },
  );

  const add = (img) => {
    showLoading(img);
    const target = watchTarget(img);
    if (!waiting.has(target)) {
      waiting.set(target, new Set());
      nearby.observe(target);
    }
    waiting.get(target).add(img);
  };

  const scan = (node) => {
    if (node.nodeType !== Node.ELEMENT_NODE) {
      return;
    }
    if (node.matches('img[loading="lazy"]')) {
      add(node);
    }
    node.querySelectorAll('img[loading="lazy"]').forEach(add);
  };

  new MutationObserver((changes) => changes.forEach((change) => change.addedNodes.forEach(scan))).observe(root, {
    childList: true,
    subtree: true,
  });
  scan(root);
}
