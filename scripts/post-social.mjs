// Sends the posts in a private calendar file that are approved and due. Nothing else is ever sent.
// Usage: node scripts/post-social.mjs <calendar.json> [--check]
//   --check  lists problems and what would go out now; sends nothing.
// Calendar: { "posts": [{ id, at, platform, article, card, text, status, minSaving? }] }
// Only "approved" posts are sent. Each is marked "sending" first, so nothing can go out twice.
// Keys come from the environment (see NETWORKS below). They are never printed.
import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { bestDeals, newsFromContent, readDeals } from "./build-news.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { cardList } from "./social-cards.mjs";

const SITE = "https://appleblueprints.com";
const GRAPH = "https://graph.facebook.com/v27.0";
// A post this late is dropped instead of sent, so a pause never ends in a burst.
const LATEST_MS = 12 * 60 * 60 * 1000;

export const trackedUrl = ({ platform, article, id }) =>
  `${SITE}/news/${article}?utm_source=${platform}&utm_medium=social&utm_campaign=news&utm_content=${id}`;

const picture = (name) => `${SITE}/media/${name}.jpg`;
const length = (text) => [...new Intl.Segmenter().segment(text)].length;

async function call(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  // Only the service's own message: never print what was sent, it holds the keys.
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}: ${data.message ?? data.error?.message ?? "no detail"}`);
  return data;
}

const form = (fields) => ({ method: "POST", body: new URLSearchParams(fields) });
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function postBluesky(post, article, env) {
  const json = { "Content-Type": "application/json" };
  const session = await call("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD }),
  });
  // Bluesky does not fetch the page's picture itself; it has to be uploaded (1 MB at most).
  let thumb;
  const image = await fetch(picture(`news-${article.slug}`));
  if (image.ok && image.headers.get("content-type") === "image/jpeg") {
    const bytes = await image.arrayBuffer();
    if (bytes.byteLength <= 1_000_000) {
      ({ blob: thumb } = await call("https://bsky.social/xrpc/com.atproto.repo.uploadBlob", {
        method: "POST",
        headers: { "Content-Type": "image/jpeg", Authorization: `Bearer ${session.accessJwt}` },
        body: bytes,
      }));
    }
  }
  const record = {
    $type: "app.bsky.feed.post",
    text: post.text,
    createdAt: new Date().toISOString(),
    langs: ["en-US"],
    embed: {
      $type: "app.bsky.embed.external",
      external: { uri: trackedUrl(post), title: article.title, description: article.summary, ...(thumb ? { thumb } : {}) },
    },
  };
  const sent = await call("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
    method: "POST",
    headers: { ...json, Authorization: `Bearer ${session.accessJwt}` },
    body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post", record }),
  });
  return sent.uri;
}

async function postThreads(post, article, env, { wait }) {
  const base = `https://graph.threads.com/v1.0/${env.THREADS_USER_ID}`;
  const container = await call(
    `${base}/threads`,
    form({ media_type: "TEXT", text: post.text, link_attachment: trackedUrl(post), access_token: env.THREADS_TOKEN }),
  );
  // Meta asks for about 30 seconds before publishing.
  await wait(30_000);
  return (await call(`${base}/threads_publish`, form({ creation_id: container.id, access_token: env.THREADS_TOKEN }))).id;
}

async function postFacebook(post, article, env) {
  const fields = { message: post.text, link: trackedUrl(post), access_token: env.FACEBOOK_PAGE_TOKEN };
  return (await call(`${GRAPH}/${env.FACEBOOK_PAGE_ID}/feed`, form(fields))).id;
}

// Instagram takes a public JPEG: it makes a container first, then publishes it once ready.
async function postInstagram(post, article, env, { wait }) {
  const image = picture(`social-${post.card}`);
  const check = await fetch(image);
  if (!check.ok || check.headers.get("content-type") !== "image/jpeg") throw new Error(`The picture ${image} is not live.`);
  const token = env.FACEBOOK_PAGE_TOKEN;
  const container = await call(`${GRAPH}/${env.INSTAGRAM_ID}/media`, form({ image_url: image, caption: post.text, access_token: token }));
  for (let attempt = 0; ; attempt += 1) {
    const { status_code: status } = await call(`${GRAPH}/${container.id}?${new URLSearchParams({ fields: "status_code", access_token: token })}`);
    if (status === "FINISHED") break;
    if (status === "ERROR" || status === "EXPIRED" || attempt >= 30) throw new Error(`Instagram did not accept the picture (${status}).`);
    await wait(10_000);
  }
  return (await call(`${GRAPH}/${env.INSTAGRAM_ID}/media_publish`, form({ creation_id: container.id, access_token: token }))).id;
}

// X goes through Buffer, which has its own approved connection to X.
async function buffer(query, variables, env) {
  const data = await call("https://api.buffer.com", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.BUFFER_API_KEY}` },
    body: JSON.stringify({ query, variables }),
  });
  if (data.errors?.length) throw new Error(`Buffer: ${data.errors[0].message}`);
  return data.data;
}

async function postX(post, article, env, { wait }) {
  const input = {
    channelId: env.BUFFER_X_CHANNEL_ID,
    text: `${post.text}\n\n${trackedUrl(post)}`,
    schedulingType: "automatic",
    mode: "shareNow",
    assets: [],
    needsApproval: false,
  };
  const { createPost } = await buffer(
    "mutation($input: CreatePostInput!) { createPost(input: $input) { ... on PostActionSuccess { post { id } } ... on MutationError { message } } }",
    { input },
    env,
  );
  if (!createPost.post) throw new Error(`Buffer: ${createPost.message}`);
  const { id } = createPost.post;
  // Buffer accepting it is not the same as X showing it, so wait for the result.
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const { post: sent } = await buffer("query($input: PostInput!) { post(input: $input) { status error { message } } }", { input: { id } }, env);
    if (sent.status === "sent") return id;
    if (sent.status === "error") throw new Error(`Buffer could not post to X: ${sent.error?.message ?? "no detail"}`);
    await wait(5_000);
  }
  throw new Error(`Buffer is still sending post ${id}: check it in Buffer, it is not retried`);
}

export const NETWORKS = {
  bluesky: { limit: 300, keys: ["BLUESKY_HANDLE", "BLUESKY_APP_PASSWORD"], post: postBluesky },
  threads: { limit: 500, keys: ["THREADS_USER_ID", "THREADS_TOKEN"], post: postThreads },
  facebook: { limit: 2000, keys: ["FACEBOOK_PAGE_ID", "FACEBOOK_PAGE_TOKEN"], post: postFacebook },
  instagram: { limit: 2200, keys: ["INSTAGRAM_ID", "FACEBOOK_PAGE_TOKEN"], post: postInstagram },
  // 280, less the link (X counts it as 23) and the blank line before it.
  x: { limit: 255, keys: ["BUFFER_API_KEY", "BUFFER_X_CHANNEL_ID"], post: postX },
};

export function problems(posts, { contentDir = CONTENT_DIR } = {}) {
  const content = loadContent(contentDir);
  const settings = JSON.parse(fs.readFileSync(`${contentDir}/social.json`, "utf8"));
  const articles = new Set(newsFromContent(content).map((article) => article.slug));
  const cards = new Set(cardList(content, settings).map((card) => card.id));
  const ids = new Set();
  const texts = new Set();
  const found = [];
  for (const post of posts) {
    const say = (what) => found.push(`${post.id}: ${what}`);
    if (!post.id || ids.has(post.id)) say("the id is missing or used twice");
    ids.add(post.id);
    const network = NETWORKS[post.platform];
    if (!network) say(`unknown platform ${post.platform}`);
    else if (length(post.text ?? "") > network.limit) say(`the text is over ${network.limit} characters`);
    if (!post.text?.trim()) say("there is no text");
    if (texts.has(`${post.platform}|${post.text}`)) say("the same text is already planned for this platform");
    texts.add(`${post.platform}|${post.text}`);
    if (!articles.has(post.article)) say("the article is not published (drafts are never posted)");
    if (!cards.has(post.card)) say(`unknown picture ${post.card}`);
    if (Number.isNaN(Date.parse(post.at))) say("the time is not a date");
  }
  return found;
}

export async function postDue(file, { contentDir = CONTENT_DIR, dealsPath, env = process.env, now = new Date(), check = false, wait = sleep } = {}) {
  const calendar = JSON.parse(fs.readFileSync(file, "utf8"));
  const invalid = problems(calendar.posts, { contentDir });
  if (invalid.length) throw new Error(`Nothing sent, the calendar has problems:\n${invalid.join("\n")}`);
  const save = () => {
    fs.writeFileSync(`${file}.tmp`, `${JSON.stringify(calendar, null, 2)}\n`, { mode: 0o600 });
    fs.renameSync(`${file}.tmp`, file);
  };
  const report = [];
  // One run at a time.
  const lock = `${file}.lock`;
  if (!check) fs.closeSync(fs.openSync(lock, "wx"));
  try {
    const articles = new Map(newsFromContent(loadContent(contentDir)).map((article) => [article.slug, article]));
    const offers = bestDeals(await readDeals(dealsPath));
    const best = Math.max(0, ...[...offers.values()].map((offer) => Math.round(offer.savingsPercent)));
    const used = new Set(); // one post per platform per run
    const note = (post, outcome) => report.push({ id: post.id, outcome });
    const mark = (post, status, detail) => {
      note(post, detail ? `${status}: ${detail}` : status);
      if (check) return;
      Object.assign(post, { status }, detail && { note: detail });
      save();
    };
    for (const post of calendar.posts) {
      if (post.status === "sending") note(post, "stopped while sending: check the account by hand, it is not retried");
      if (post.status !== "approved" || Date.parse(post.at) > now.getTime()) continue;
      if (now.getTime() - Date.parse(post.at) > LATEST_MS) {
        mark(post, "missed", "more than 12 hours late");
        continue;
      }
      const network = NETWORKS[post.platform];
      if (used.has(post.platform)) continue;
      if (!network.keys.every((key) => env[key])) {
        note(post, `waiting: ${post.platform} is not connected`);
        continue;
      }
      if (post.minSaving && best < post.minSaving) {
        mark(post, "held", `the best saving is now ${best}%, the text says ${post.minSaving}%`);
        continue;
      }
      used.add(post.platform);
      if (check) {
        note(post, "would be sent");
        continue;
      }
      // A link to a page that is not live yet would be a broken post.
      const page = await fetch(`${SITE}/news/${post.article}`);
      if (!page.ok) {
        note(post, `waiting: the article page answered ${page.status}`);
        continue;
      }
      mark(post, "sending");
      try {
        post.result = await network.post(post, articles.get(post.article), env, { wait });
        post.postedAt = new Date().toISOString();
        mark(post, "posted");
      } catch (error) {
        mark(post, "failed", error.message);
      }
    }
  } finally {
    if (!check) fs.rmSync(lock, { force: true });
  }
  return report;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [file, flag] = process.argv.slice(2);
  const report = await postDue(file, { check: flag === "--check" });
  console.log(report.length ? report.map(({ id, outcome }) => `${id} -> ${outcome}`).join("\n") : "Nothing is due.");
  if (report.some(({ outcome }) => /^(failed|stopped)/.test(outcome))) process.exitCode = 1;
}
