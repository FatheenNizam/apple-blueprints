// Exit 0 when the staged content differs from the last commit in what visitors see, else 1.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const visible = (text) => {
  const e = text ? JSON.parse(text) : {};
  return e.publishedVersion && !e.archivedVersion ? JSON.stringify(e.fields) : null;
};
const changed = git("diff", "--cached", "--name-only", "--", "content").split("\n").filter(Boolean);
const live = changed.some((file) => {
  if (!file.startsWith("content/entries/")) return true;
  let before = "";
  try {
    before = git("show", `HEAD:${file}`);
  } catch {}
  return visible(before) !== visible(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
});
process.exit(live ? 0 : 1);
