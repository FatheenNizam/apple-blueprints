import assert from "node:assert/strict";
import fs from "node:fs";
import { cp, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import sharp from "sharp";
import { CONTENT_DIR, loadContent } from "../scripts/content-store.mjs";
import { postDue, problems, routes, trackedUrl } from "../scripts/post-social.mjs";
import { cardList, renderCard } from "../scripts/social-cards.mjs";

const slug = "2026-12-26-buy-now-or-wait-december";
const env = {
  BLUESKY_HANDLE: "example.bsky.social",
  BLUESKY_APP_PASSWORD: "example",
  THREADS_USER_ID: "1",
  THREADS_TOKEN: "example",
  BUFFER_API_KEY: "example",
  BUFFER_X_CHANNEL_ID: "4",
  BUFFER_FACEBOOK_CHANNEL_ID: "5",
  BUFFER_INSTAGRAM_CHANNEL_ID: "6",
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

// Buffer from 2027-04-14: a picture is attached by the id of an upload, a link to it is refused.
const created = ({ assets }) =>
  assets.every((asset) => asset.image?.id && !asset.image.url) ? { post: { id: "p1" } } : { message: "Attach the asset by id" };

function network(t, { fail } = {}) {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const address = String(url);
    sent.push({ url: address, body: options.body });
    if (fail && address.includes(fail)) return Response.json({ error: { message: "refused" } }, { status: 400 });
    if (address.endsWith(".jpg")) return new Response(new Uint8Array(10), { headers: { "content-type": "image/jpeg" } });
    if (address.endsWith("uploadBlob")) return Response.json({ blob: { ref: "picture" } });
    if (address === "https://uploads.buffer.com/uploads/url") return Response.json({ id: "asset1", status: "ready" });
    if (address.startsWith("https://api.buffer.com")) {
      const { query, variables } = JSON.parse(options.body);
      if (query.includes("channel(")) return Response.json({ data: { channel: { organizationId: "org1" } } });
      if (query.startsWith("mutation")) return Response.json({ data: { createPost: created(variables.input) } });
      return Response.json({ data: { post: { status: "sent", error: null } } });
    }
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
  const created = sent
    .filter(({ url }) => url.startsWith("https://api.buffer.com"))
    .map(({ body }) => JSON.parse(body))
    .filter(({ query }) => query.startsWith("mutation"))
    .map(({ variables }) => variables.input);
  assert.deepEqual(created.map((input) => input.channelId), ["5", "6"]);
  const [facebook, instagram] = created;
  assert.equal(facebook.text, "Hello");
  assert.deepEqual(facebook.assets, []);
  assert.deepEqual(facebook.metadata.facebook, { type: "post", linkAttachment: { url: trackedUrl(post("facebook")) } });
  assert.equal(instagram.text, "Hello");
  assert.deepEqual(instagram.assets, [{ image: { id: "asset1" } }]);
  const upload = sent.find(({ url }) => url === "https://uploads.buffer.com/uploads/url");
  const { url, metadata } = JSON.parse(upload.body);
  assert.match(url, /\/media\/social-.+\.jpg$/);
  assert.deepEqual(metadata, { filename: url.split("/").pop(), organizationId: "org1" });
  assert.deepEqual(instagram.metadata.instagram, { type: "post", shouldShareToFeed: true });
  assert.ok(created.every((input) => input.mode === "shareNow" && input.schedulingType === "automatic" && input.needsApproval === false));
  assert.ok(!sent.some(({ url }) => url.includes("graph.facebook.com")));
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
  const sent = network(t, { fail: "api.buffer.com" });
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

function buffer(t, status, { refuse, picture = "image/jpeg", dropped, upload = () => Response.json({ id: "asset1", status: "ready" }), asset } = {}) {
  const sent = [];
  t.mock.method(globalThis, "fetch", async (url, options = {}) => {
    const address = String(url);
    if (address.endsWith(".jpg")) return new Response("x", { headers: { "content-type": picture } });
    if (address === "https://uploads.buffer.com/uploads/url") return upload();
    if (!address.startsWith("https://api.buffer.com")) return new Response("page");
    const { query, variables } = JSON.parse(options.body);
    sent.push({ query, variables });
    if (query.includes("channel(")) return Response.json({ data: { channel: { organizationId: "org1" } } });
    if (query.includes("assets(")) return Response.json({ data: { assets: { edges: [{ node: { id: "asset1", status: asset } }] } } });
    if (query.startsWith("mutation")) {
      if (dropped) throw new TypeError("fetch failed");
      return Response.json({ data: { createPost: refuse ? { message: refuse } : created(variables.input) } });
    }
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

const mutations = (sent) => sent.filter(({ query }) => query.startsWith("mutation")).length;

for (const platform of ["facebook", "instagram"]) {
  test(`${platform}: a refusal or network error from Buffer is marked failed and never sent again`, async (t) => {
    for (const [status, options, why] of [
      ["error", {}, /X said no/],
      ["sent", { refuse: "Channel is locked" }, /Channel is locked/],
      ["sent", { dropped: true }, /fetch failed\. Check Buffer before approving/],
    ]) {
      const sent = buffer(t, status, options);
      const file = await calendar([post(platform)]);
      await run(file);
      await run(file);
      assert.equal(read(file)[0].status, "failed");
      assert.match(read(file)[0].note, why);
      assert.equal(mutations(sent), 1);
      t.mock.restoreAll();
    }
  });

  test(`${platform}: once Buffer accepted a post it is not created again, even if approved again`, async (t) => {
    const sent = buffer(t, "sending");
    const file = await calendar([post(platform)]);
    await run(file);
    assert.equal(read(file)[0].status, "failed");
    assert.match(read(file)[0].note, /still sending post p1/);
    assert.equal(read(file)[0].bufferId, "p1");
    fs.writeFileSync(file, JSON.stringify({ posts: [{ ...read(file)[0], status: "approved" }] }));
    const [{ outcome }] = await run(file);
    assert.match(outcome, /^not sent: Buffer already has it as p1/);
    assert.equal(mutations(sent), 1);
  });

  test(`${platform}: waits until its Buffer channel is set`, async (t) => {
    const sent = buffer(t, "sent");
    const file = await calendar([post(platform)]);
    const [{ outcome }] = await run(file, { env: { BUFFER_API_KEY: "example" } });
    assert.equal(outcome, `waiting: ${platform} is not connected`);
    assert.equal(read(file)[0].status, "approved");
    assert.equal(sent.length, 0);
  });
}

test("Instagram is not sent to Buffer when the picture is not live", async (t) => {
  const sent = buffer(t, "sent", { picture: "text/html" });
  const file = await calendar([post("instagram")]);
  await run(file);
  assert.equal(read(file)[0].status, "failed");
  assert.match(read(file)[0].note, /is not live/);
  assert.equal(sent.length, 0);
});

test("Instagram: a failed or unfinished picture upload creates no post", async (t) => {
  const processing = () => Response.json({ id: "asset1", status: "processing" }, { status: 202 });
  for (const [options, why] of [
    [{ upload: () => Response.json({ error: "forbidden" }, { status: 403 }) }, /upload failed, nothing was posted .*403.*assets:write/],
    [{ upload: () => { throw new TypeError("fetch failed"); } }, /upload failed, nothing was posted \(fetch failed\)/],
    [{ upload: () => Response.json({}) }, /did not take the picture/],
    [{ upload: processing, asset: "processing" }, /did not take the picture.*processing/],
    [{ upload: processing, asset: "failed" }, /did not take the picture.*failed/],
  ]) {
    const sent = buffer(t, "sent", options);
    const file = await calendar([post("instagram")]);
    await run(file);
    assert.equal(read(file)[0].status, "failed");
    assert.match(read(file)[0].note, why);
    assert.equal(read(file)[0].bufferId, undefined);
    assert.equal(mutations(sent), 0);
    t.mock.restoreAll();
  }
});

test("Instagram waits for a slow upload, then posts it by id", async (t) => {
  const sent = buffer(t, "sent", { upload: () => Response.json({ id: "asset1", status: "processing" }, { status: 202 }), asset: "ready" });
  const file = await calendar([post("instagram")]);
  await run(file);
  assert.equal(read(file)[0].status, "posted");
  assert.deepEqual(sent.find(({ query }) => query.startsWith("mutation")).variables.input.assets, [{ image: { id: "asset1" } }]);
});

test("--check lists each approved post's Buffer channel and Instagram picture, without any key", () => {
  const [facebook, instagram, x, bluesky, ...rest] = routes(
    [post("facebook"), post("instagram"), post("x"), post("bluesky"), post("threads", { status: "failed" })],
    { ...env, BUFFER_FACEBOOK_CHANNEL_ID: "" },
  );
  assert.match(facebook, /Buffer channel NOT SET \(BUFFER_FACEBOOK_CHANNEL_ID\) \| link .*utm_source=facebook/);
  assert.match(instagram, /Buffer channel 6 \| picture https:\/\/appleblueprints\.com\/media\/social-.+\.jpg$/);
  assert.match(x, /Buffer channel 4 \| link /);
  assert.match(bluesky, /\| direct \| link /);
  assert.equal(rest.length, 0);
});
