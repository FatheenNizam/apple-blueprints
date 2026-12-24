// One-time move from a Contentful backup folder to content/. Usage:
//   node scripts/import-contentful.mjs <backup-dir> <asset-files-dir>
import fs from "node:fs";
import path from "node:path";
import { CONTENT_DIR, LOCALE, toPlainFields } from "./content-store.mjs";

const [backup, files] = process.argv.slice(2);
const read = (name) => JSON.parse(fs.readFileSync(path.join(backup, `${name}.json`), "utf8"));
const write = (file, value) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(value, null, 2)}\n`);
};

fs.rmSync(CONTENT_DIR, { recursive: true, force: true });
const contentTypes = Object.fromEntries(
  read("content_types").map((t) => [t.sys.id, { sys: { id: t.sys.id }, name: t.name, fields: t.fields }]),
);
write(path.join(CONTENT_DIR, "model.json"), {
  contentTypes,
  locales: read("locales").map((l) => ({ code: l.code, default: l.default })),
});

const assets = {};
fs.mkdirSync(path.join(CONTENT_DIR, "media"), { recursive: true });
for (const asset of read("assets")) {
  const file = asset.fields.file?.[LOCALE];
  if (!file?.url || !asset.sys.publishedVersion || asset.sys.archivedVersion) continue;
  const name = `${asset.sys.id}${path.extname(file.fileName || file.url).toLowerCase()}`;
  fs.copyFileSync(path.join(files, `${asset.sys.id}-${file.url.split("/").at(-2)}`), path.join(CONTENT_DIR, "media", name));
  assets[asset.sys.id] = {
    title: asset.fields.title?.[LOCALE] ?? "",
    description: asset.fields.description?.[LOCALE] ?? "",
    file: name,
    contentType: file.contentType,
    width: file.details?.image?.width,
    height: file.details?.image?.height,
    size: file.details?.size,
  };
}
write(path.join(CONTENT_DIR, "assets.json"), assets);

let count = 0;
for (const e of read("entries")) {
  if (e.sys.archivedVersion) continue; // archived entries stay in the backup only
  const type = e.sys.contentType.sys.id;
  const fields = toPlainFields(e.fields);
  // A published entry with unpublished edits: the live site's copy is taken from catalog-data.json below.
  const { version, publishedVersion, createdAt, updatedAt } = e.sys;
  const record = { id: e.sys.id, version, publishedVersion, createdAt, updatedAt, fields };
  if (publishedVersion && version > publishedVersion + 1) {
    record.pending = fields;
    console.log(`Unpublished edits kept as pending: ${type} ${e.sys.id}`);
  }
  const name = type === "product" && fields.slug ? fields.slug : e.sys.id;
  write(path.join(CONTENT_DIR, "entries", type, `${name}.json`), record);
  count += 1;
}
console.log(`Imported ${count} entries and ${Object.keys(assets).length} pictures.`);
