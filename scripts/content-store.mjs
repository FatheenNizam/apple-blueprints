// The site's content lives in content/ as plain JSON files:
//   model.json                     the fields each kind of entry may have
//   entries/<type>/<name>.json     one file per product, source, menu item, etc.
//   assets.json + media/           pictures
// An entry is shown on the site only when it has "publishedVersion". "pending" holds
// saved changes to a published entry that are not on the site yet.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const CONTENT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "content");
export const LOCALE = "en-US";

const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"));
const toJson = (value) => `${JSON.stringify(value, null, 2)}\n`;

export function loadContent(dir = CONTENT_DIR) {
  const model = readJson(path.join(dir, "model.json"));
  const assets = readJson(path.join(dir, "assets.json"));
  const entries = [];
  const root = path.join(dir, "entries");
  for (const type of fs.readdirSync(root).sort())
    for (const name of fs.readdirSync(path.join(root, type)).sort())
      if (name.endsWith(".json")) entries.push({ ...readJson(path.join(root, type, name)), type, file: path.join(root, type, name) });
  return { dir, model, assets, entries };
}

const fingerprint = (entry) => crypto.createHash("sha256").update(JSON.stringify([entry.fields, entry.pending ?? null])).digest("hex").slice(0, 12);
const fieldDef = (model, type, id) => model.contentTypes[type]?.fields.find((f) => f.id === id);
const linkType = (def) => (def?.type === "Link" ? def.linkType : def?.items?.type === "Link" ? def.items.linkType : null);

// Plain stored values <-> the { "en-US": value } shape with link objects that the news bot works with.
export function toManagementFields(model, type, plain) {
  return Object.fromEntries(
    Object.entries(plain).map(([id, value]) => {
      const kind = linkType(fieldDef(model, type, id));
      const link = (target) => ({ sys: { type: "Link", linkType: kind, id: target } });
      return [id, { [LOCALE]: !kind ? value : Array.isArray(value) ? value.map(link) : link(value) }];
    }),
  );
}

export function toPlainFields(fields) {
  const plain = (value) => (value?.sys?.type === "Link" ? value.sys.id : Array.isArray(value) ? value.map(plain) : value);
  return Object.fromEntries(
    Object.entries(fields)
      .filter(([, byLocale]) => byLocale?.[LOCALE] != null)
      .map(([id, byLocale]) => [id, plain(byLocale[LOCALE])]),
  );
}

export function toManagementEntry(model, entry) {
  const sys = { id: entry.id, type: "Entry", contentType: { sys: { type: "Link", linkType: "ContentType", id: entry.type } } };
  // "savedAs" marks what the bot last wrote. If it no longer matches, a person edited the file since.
  const edited = entry.savedAs && entry.savedAs !== fingerprint(entry) ? 1 : 0;
  for (const key of ["version", "publishedVersion", "archivedVersion", "createdAt", "updatedAt"])
    if (entry[key] != null) sys[key] = key.endsWith("ersion") && key !== "archivedVersion" ? entry[key] + edited : entry[key];
  return { sys, fields: toManagementFields(model, entry.type, entry.pending ?? entry.fields) };
}

const fileName = (type, id, fields) => (type === "product" && /^[a-z0-9-]+$/.test(fields.slug || "") ? fields.slug : id);

// Writes back only what changed. Returns { written, live }: live is true when the site's content changed.
export function saveEntries(content, managementEntries, now = new Date().toISOString()) {
  const known = new Map(content.entries.map((e) => [e.id, e]));
  let written = 0;
  let live = false;
  for (const m of managementEntries) {
    const before = known.get(m.sys.id);
    if (before && toManagementEntry(content.model, before).sys.version === m.sys.version) continue;
    const type = m.sys.contentType.sys.id;
    const working = toPlainFields(m.fields);
    const { publishedVersion, archivedVersion, version } = m.sys;
    const hasPending = publishedVersion && version > publishedVersion + 1 && before?.publishedVersion;
    const fields = hasPending ? before.fields : working;
    const published = Boolean(publishedVersion);
    const changedLive = published !== Boolean(before?.publishedVersion) || (published && toJson(fields) !== toJson(before?.fields));
    const record = {
      id: m.sys.id,
      version,
      ...(publishedVersion && { publishedVersion }),
      ...(archivedVersion && { archivedVersion }),
      createdAt: before?.createdAt ?? now,
      updatedAt: changedLive || !before ? now : before.updatedAt,
      fields,
      ...(hasPending && { pending: working }),
    };
    record.savedAs = fingerprint(record);
    const file = before?.file ?? path.join(content.dir, "entries", type, `${fileName(type, m.sys.id, working)}.json`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, toJson(record));
    written += 1;
    live ||= changedLive;
  }
  return { written, live };
}
