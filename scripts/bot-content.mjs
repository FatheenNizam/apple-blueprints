// Runs the news bot against the files in content/. The bot speaks the Contentful API;
// here those calls are answered in memory from the files and saved back afterwards.
import fs from "node:fs";
import { loadContent, saveEntries, toManagementEntry } from "./content-store.mjs";

export function openContentForBot(config, createReplica, dir) {
  const content = loadContent(dir);
  Object.assign(config, { spaceId: "content", environmentId: "master", cmaToken: "content-files" });
  const replica = createReplica(
    {
      contentTypes: content.model.contentTypes,
      locales: content.model.locales,
      entries: content.entries.map((e) => toManagementEntry(content.model, e)),
    },
    config.spaceId,
    config.environmentId,
    config.environmentId,
  );
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, opts = {}) => replica(String(url), opts) ?? realFetch(url, opts);
  return {
    save() {
      globalThis.fetch = realFetch;
      const result = saveEntries(content, [...replica.entries.values()]);
      if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `written=${result.written}\nlive=${result.live}\n`);
      return result;
    },
  };
}
