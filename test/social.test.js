import assert from "node:assert/strict";
import fs from "node:fs";
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { CONTENT_DIR, loadContent } from "../scripts/content-store.mjs";
import { postDue, problems, trackedUrl } from "../scripts/post-social.mjs";
import { cardList, renderCard } from "../scripts/social-cards.mjs";

const slug = "2026-12-26-buy-now-or-wait-december";
const env = {
  BLUESKY_HANDLE: "example.bsky.social",
  BLUESKY_APP_PASSWORD: "example",
  THREADS_USER_ID: "1",
  THREADS_TOKEN: "example",
  FACEBOOK_PAGE_ID: "2",
  FACEBOOK_PAGE_TOKEN: "example",
  INSTAGRAM_ID: "3",
  BUFFER_API_KEY: "example",
  BUFFER_X_CHANNEL_ID: "4",
};
const now = new Date("2027-01-05T17:00:00Z");
const post = (platform, extra = {}) => ({
  id: `a-${platform}`,
  at: "2027-01-05T12:00:00-05:00",
  platform,
  article: slug,
  card: slug,
  text: "Hello",
  status: "approved",
  ...extra,
});

async function calendar(posts) {
  const file = join(await mkdtemp(join(tmpdir(), "social-")), "calendar.json");
  fs.writeFileSync(file, JSON.stringify({ posts }));
  return file;
}
const read = (file) => JSON.parse(fs.readFileSync(file, "utf8")).posts;

function network(t, { fail } = {}) {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const address = String(url);
    sent.push({ url: address, body: options.body });
    if (fail && address.includes(fail)) return Response.json({ error: { message: "refused" } }, { status: 400 });
    if (address.endsWith(".jpg")) return new Response(new Uint8Array(10), { headers: { "content-type": "image/jpeg" } });
    if (address.endsWith("uploadBlob")) return Response.json({ blob: { ref: "picture" } });
    if (address.includes("fields=status_code")) return Response.json({ status_code: "FINISHED" });
    return Response.json({ id: "1", accessJwt: "token", did: "did:example", uri: "at://post" });
  });
  return sent;
}
const run = (file, extra) => postDue(file, { env, now, wait: async () => {}, ...extra });

test("each platform gets the tracked link, and an approved post goes out only once", async (t) => {
  const sent = network(t);
  const file = await calendar(["bluesky", "threads", "facebook", "instagram"].map((platform) => post(platform)));
  await run(file);
  assert.deepEqual(read(file).map((item) => item.status), ["posted", "posted", "posted", "posted"]);
  const record = JSON.parse(sent.find(({ url }) => url.endsWith("createRecord")).body).record;
  assert.equal(record.embed.external.uri, trackedUrl(post("bluesky")));
  assert.deepEqual(record.embed.external.thumb, { ref: "picture" });
  assert.match(sent.find(({ url }) => url.endsWith("/2/feed")).body.get("link"), /utm_source=facebook&utm_medium=social/);
  assert.match(sent.find(({ url }) => url.endsWith("/3/media")).body.get("image_url"), /\/media\/social-.+\.jpg$/);
  assert.ok(sent.some(({ url }) => url.endsWith("/3/media_publish")));
  const count = sent.length;
  await run(file);
  assert.equal(sent.length, count);
});

test("drafts, future posts and very late posts are never sent", async (t) => {
  const sent = network(t);
  const file = await calendar([
    post("bluesky", { status: "draft" }),
    post("threads", { at: "2027-01-06T12:00:00-05:00" }),
    post("facebook", { at: "2027-01-03T12:00:00-05:00" }),
  ]);
  await run(file);
  assert.equal(sent.length, 0);
  assert.deepEqual(read(file).map((item) => item.status), ["draft", "approved", "missed"]);
});

test("a refused post is marked failed and not retried", async (t) => {
  const sent = network(t, { fail: "/2/feed" });
  const file = await calendar([post("facebook")]);
  await run(file);
  assert.equal(read(file)[0].status, "failed");
  const count = sent.length;
  await run(file);
  assert.equal(sent.length, count);
});

test("a deals post is held when the saving it names is gone", async (t) => {
  const sent = network(t);
  const file = await calendar([post("facebook", { minSaving: 99 })]);
  await run(file);
  assert.equal(read(file)[0].status, "held");
  assert.equal(sent.length, 0);
});

test("--check changes nothing, and a bad calendar sends nothing", async (t) => {
  const sent = network(t);
  const file = await calendar([post("bluesky")]);
  assert.equal((await run(file, { check: true }))[0].outcome, "would be sent");
  assert.equal(read(file)[0].status, "approved");
  assert.equal(sent.length, 0);
  assert.equal(problems([post("bluesky", { article: "no-such-article" })]).length, 1);
  assert.equal(problems([post("bluesky", { text: "x".repeat(301) })]).length, 1);
  await assert.rejects(async () => run(await calendar([post("bluesky", { article: "nope" })])), /Nothing sent/);
  assert.equal(sent.length, 0);
});

test("social pictures are upright Instagram JPEGs", async () => {
  const settings = JSON.parse(fs.readFileSync(join(CONTENT_DIR, "social.json"), "utf8"));
  const cards = cardList(loadContent(CONTENT_DIR), settings);
  assert.ok(cards.length >= settings.cards.length);
  const { width, height, format } = await sharp(await renderCard(cards.at(-1))).metadata();
  assert.deepEqual([width, height, format], [1080, 1350, "jpeg"]);
});

function buffer(t, status) {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    if (!String(url).startsWith("https://api.buffer.com")) return new Response("page");
    const { query, variables } = JSON.parse(options.body);
    sent.push({ query, variables });
    if (query.startsWith("mutation")) return Response.json({ data: { createPost: { post: { id: "p1" } } } });
    return Response.json({ data: { post: { status, error: status === "error" ? { message: "X said no" } : null } } });
  });
  return sent;
}

test("an X post goes through Buffer with its tracked link", async (t) => {
  const sent = buffer(t, "sent");
  const file = await calendar([post("x")]);
  await run(file);
  assert.equal(read(file)[0].status, "posted");
  assert.equal(sent[0].variables.input.text, `Hello\n\n${trackedUrl(post("x"))}`);
  assert.equal(sent[0].variables.input.mode, "shareNow");
});

test("an X post that Buffer could not send is marked failed", async (t) => {
  buffer(t, "error");
  const file = await calendar([post("x")]);
  await run(file);
  assert.equal(read(file)[0].status, "failed");
  assert.match(read(file)[0].note, /X said no/);
});
