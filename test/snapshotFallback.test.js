import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildCatalogSnapshot } from "../scripts/build-catalog-snapshot.mjs";

const snapshot = (generatedAt, id) => ({ generatedAt, products: { items: [{ sys: { id } }] } });
const serve = (data) => async () => ({ ok: true, status: 200, text: async () => JSON.stringify(data) });

async function fallbackWith(live) {
  const dir = await mkdtemp(join(tmpdir(), "snap-"));
  const paths = { generatedPath: join(dir, "g.json"), publicPath: join(dir, "p.json") };
  await writeFile(paths.generatedPath, JSON.stringify(snapshot("2026-12-02T00:00:00Z", "repo")));
  await buildCatalogSnapshot({ env: {}, ...paths, liveUrl: "https://x.test/c.json", fetchImpl: serve(live) });
  return JSON.parse(await readFile(paths.publicPath, "utf8")).products.items[0].sys.id;
}

test("keeps the newer live catalog when Contentful is unavailable", async () => {
  assert.equal(await fallbackWith(snapshot("2026-12-03T00:00:00Z", "live")), "live");
});

test("keeps the repository catalog when the live one is older or unusable", async () => {
  assert.equal(await fallbackWith(snapshot("2026-12-01T00:00:00Z", "live")), "repo");
  assert.equal(await fallbackWith({ error: "nope" }), "repo");
});
