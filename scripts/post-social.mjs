// Posts one published article to Bluesky and Threads. Run only after it has been approved.
// Usage: node scripts/post-social.mjs <article-page-address> [--dry-run]
// Keys come from the environment: BLUESKY_HANDLE, BLUESKY_APP_PASSWORD, THREADS_USER_ID, THREADS_TOKEN.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { newsFromContent } from "./build-news.mjs";
import { CONTENT_DIR, loadContent } from "./content-store.mjs";
import { STATE_FILE } from "./draft-news.mjs";

const SITE = "https://appleblueprints.com";

export const blueskyRecord = (article, url, thumb, now = new Date()) => ({
  $type: "app.bsky.feed.post",
  text: article.socialPost,
  createdAt: now.toISOString(),
  langs: ["en-US"],
  embed: {
    $type: "app.bsky.embed.external",
    external: { uri: url, title: article.title, description: article.summary, ...(thumb ? { thumb } : {}) },
  },
});

async function call(url, options) {
  const response = await fetch(url, options);
  const data = await response.json().catch(() => ({}));
  // Only the service's own message: never print what was sent, it holds the keys.
  if (!response.ok) throw new Error(`${new URL(url).host} answered ${response.status}: ${data.message ?? data.error?.message ?? "no detail"}`);
  return data;
}

async function postBluesky(article, url, env) {
  const json = { "Content-Type": "application/json" };
  const session = await call("https://bsky.social/xrpc/com.atproto.server.createSession", {
    method: "POST",
    headers: json,
    body: JSON.stringify({ identifier: env.BLUESKY_HANDLE, password: env.BLUESKY_APP_PASSWORD }),
  });
  // Bluesky does not fetch the page's picture itself; it has to be uploaded (1 MB at most).
  let thumb;
  const picture = await fetch(`${SITE}/media/news-${article.slug}.jpg`);
  if (picture.ok && picture.headers.get("content-type") === "image/jpeg") {
    const bytes = await picture.arrayBuffer();
    if (bytes.byteLength <= 1_000_000) {
      ({ blob: thumb } = await call("https://bsky.social/xrpc/com.atproto.repo.uploadBlob", {
        method: "POST",
        headers: { "Content-Type": "image/jpeg", Authorization: `Bearer ${session.accessJwt}` },
        body: bytes,
      }));
    }
  }
  const post = await call("https://bsky.social/xrpc/com.atproto.repo.createRecord", {
    method: "POST",
    headers: { ...json, Authorization: `Bearer ${session.accessJwt}` },
    body: JSON.stringify({ repo: session.did, collection: "app.bsky.feed.post", record: blueskyRecord(article, url, thumb) }),
  });
  return post.uri;
}

async function postThreads(article, url, env) {
  const base = `https://graph.threads.com/v1.0/${env.THREADS_USER_ID}`;
  const container = await call(`${base}/threads`, {
    method: "POST",
    body: new URLSearchParams({ media_type: "TEXT", text: article.socialPost, link_attachment: url, access_token: env.THREADS_TOKEN }),
  });
  // Meta asks for about 30 seconds before publishing.
  await new Promise((done) => setTimeout(done, 30_000));
  const post = await call(`${base}/threads_publish`, {
    method: "POST",
    body: new URLSearchParams({ creation_id: container.id, access_token: env.THREADS_TOKEN }),
  });
  return post.id;
}

const NETWORKS = [
  { name: "bluesky", ready: (env) => env.BLUESKY_HANDLE && env.BLUESKY_APP_PASSWORD, post: postBluesky },
  { name: "threads", ready: (env) => env.THREADS_USER_ID && env.THREADS_TOKEN, post: postThreads },
];

export async function postSocial(slug, { contentDir = CONTENT_DIR, env = process.env, dryRun = false } = {}) {
  const article = newsFromContent(loadContent(contentDir)).find((item) => item.slug === slug);
  if (!article) throw new Error(`No published article called ${slug}. Drafts are never posted.`);
  const url = `${SITE}/news/${slug}`;
  if (dryRun) return { url, text: article.socialPost };

  const networks = NETWORKS.filter((network) => network.ready(env));
  if (!networks.length) throw new Error("No social account is connected.");
  // A link to a page that is not live yet would be a broken post.
  const page = await fetch(url);
  if (!page.ok) throw new Error(`${url} is not live yet (${page.status}).`);

  const stateFile = path.join(contentDir, STATE_FILE);
  const state = fs.existsSync(stateFile) ? JSON.parse(fs.readFileSync(stateFile, "utf8")) : { announced: [], advice: {} };
  state.posted ??= {};
  const done = (state.posted[slug] ??= {});
  for (const network of networks) {
    if (done[network.name]) continue; // never post the same article twice
    done[network.name] = await network.post(article, url, env);
    // Saved after each one, so a later failure can't lead to a repeat.
    fs.writeFileSync(stateFile, `${JSON.stringify(state, null, 2)}\n`);
  }
  return done;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [slug, flag] = process.argv.slice(2);
  console.log(await postSocial(slug, { dryRun: flag === "--dry-run" }));
}
