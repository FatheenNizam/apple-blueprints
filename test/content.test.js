import assert from "node:assert/strict";
import { cp, mkdtemp } from "node:fs/promises";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CONFIG, createReplica, makeValidator } from "../scripts/apple-news-bot.mjs";
import { openContentForBot } from "../scripts/bot-content.mjs";
import { buildCatalogSnapshot, catalogFromContent } from "../scripts/build-catalog-snapshot.mjs";
import { CONTENT_DIR, loadContent, toManagementEntry } from "../scripts/content-store.mjs";

const content = loadContent();

test("every published entry is valid, linked and has its pictures", () => {
  const entries = content.entries.map((e) => toManagementEntry(content.model, e));
  const byId = new Map(entries.map((e) => [e.sys.id, e]));
  assert.equal(byId.size, entries.length, "two entries share an id");
  const validate = makeValidator({
    contentTypes: content.model.contentTypes,
    locales: content.model.locales,
    lookup: (id) => byId.get(id),
    all: () => byId.values(),
  });
  const problems = content.entries
    .filter((e) => e.publishedVersion && !e.pending)
    .flatMap((e) => validate(e.type, byId.get(e.id).fields, true, e.id).map((m) => `${e.file}: ${m}`));
  assert.deepEqual(problems, []);
  for (const { file } of Object.values(content.assets)) assert.ok(fs.existsSync(join(CONTENT_DIR, "media", file)), file);
});

test("drafts and unpublished edits never reach the site", () => {
  const copy = structuredClone(content);
  const [first, second] = copy.entries.filter((e) => e.type === "product" && e.publishedVersion);
  delete first.publishedVersion;
  second.pending = { ...second.fields, productName: "Not yet approved" };
  const names = catalogFromContent(copy).products.items.map((p) => p.fields.productName);
  assert.ok(!names.includes(first.fields.productName));
  assert.ok(names.includes(second.fields.productName) && !names.includes("Not yet approved"));
});

test("the bot's drafts and publishes are saved to the files correctly", async () => {
  const dir = await mkdtemp(join(tmpdir(), "content-"));
  await cp(CONTENT_DIR, dir, { recursive: true, filter: (source) => !source.endsWith("media") });
  const target = loadContent(dir).entries.find((e) => e.type === "product" && e.publishedVersion && !e.pending);
  const saved = { ...CONFIG };
  const change = async (publish, description) => {
    const store = openContentForBot(CONFIG, createReplica, dir);
    const url = `https://api.contentful.com/spaces/content/environments/master/entries/${target.id}`;
    const entry = await (await fetch(url)).json();
    entry.fields.description = { "en-US": description };
    const headers = (version) => ({ "X-Contentful-Version": String(version) });
    const updated = await (await fetch(url, { method: "PUT", headers: headers(entry.sys.version), body: JSON.stringify({ fields: entry.fields }) })).json();
    if (publish) assert.ok((await fetch(`${url}/published`, { method: "PUT", headers: headers(updated.sys.version) })).ok);
    return store.save();
  };
  const read = () => loadContent(dir).entries.find((e) => e.id === target.id);
  try {
    assert.deepEqual(await change(false, "A draft."), { written: 1, live: false });
    assert.equal(read().fields.description, target.fields.description);
    assert.equal(read().pending.description, "A draft.");
    assert.deepEqual(await change(true, "Published."), { written: 1, live: true });
    assert.equal(read().fields.description, "Published.");
    assert.equal(read().pending, undefined);
    // A person edits the file by hand: the bot sees a newer version and keeps the edit.
    const record = read();
    const { file, type, ...plain } = record;
    const version = toManagementEntry(content.model, record).sys.version;
    plain.fields.description = "Edited by hand.";
    fs.writeFileSync(file, JSON.stringify(plain));
    const after = toManagementEntry(content.model, read());
    assert.equal(after.sys.version, version + 1);
    assert.equal(after.fields.description["en-US"], "Edited by hand.");
  } finally {
    Object.assign(CONFIG, saved);
  }
});

test("a build with no content stops instead of publishing an empty site", async () => {
  const dir = await mkdtemp(join(tmpdir(), "empty-"));
  await cp(join(CONTENT_DIR, "model.json"), join(dir, "model.json"));
  fs.writeFileSync(join(dir, "assets.json"), "{}");
  fs.mkdirSync(join(dir, "entries"));
  await assert.rejects(() => buildCatalogSnapshot({ contentDir: dir, generatedPath: join(dir, "a.json"), publicPath: join(dir, "b.json") }));
});
