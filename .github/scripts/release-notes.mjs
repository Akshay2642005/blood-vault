import { readFileSync, writeFileSync } from "node:fs";

const version = process.argv[2] ?? "";
if (!version) { console.error("usage: release-notes.mjs <version>"); process.exit(2); }
const lines = readFileSync("CHANGELOG.md", "utf8").split(/\r?\n/);
const start = lines.findIndex((line) => new RegExp(`^## \\[?v?${version.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\]?(\\s|$)`).test(line));
if (start === -1) { console.error(`no CHANGELOG section for ${version}`); process.exit(1); }
const body = [];
for (let i = start + 1; i < lines.length; i += 1) {
  if (lines[i].startsWith("## ")) break;
  body.push(lines[i]);
}
const text = body.join("\n").trim();
if (!text) { console.error(`empty CHANGELOG section for ${version}`); process.exit(1); }
writeFileSync("release-notes.md", text + "\n");
console.log(`release-notes.md written for ${version}`);
