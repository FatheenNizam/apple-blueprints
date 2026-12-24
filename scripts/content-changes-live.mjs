// Exit 0 when content differs in what visitors see, else 1.
// Compares the staged files with the last commit, or HEAD with the commit given as an argument.
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" });
const visible = (text) => {
  const e = text ? JSON.parse(text) : {};
  return e.publishedVersion && !e.archivedVersion ? JSON.stringify(e.fields) : null;
};
const base = process.argv[2];
const changed = git("diff", ...(base ? [base, "HEAD"] : ["--cached"]), "--name-only", "--", "content").split("\n").filter(Boolean);
const live = changed.some((file) => {
  if (!file.startsWith("content/entries/")) return true;
  let before = "";
  try {
    before = git("show", `${base || "HEAD"}:${file}`);
  } catch {}
  return visible(before) !== visible(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "");
});
process.exit(live ? 0 : 1);
