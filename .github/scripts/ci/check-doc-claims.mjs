import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const roots = ["README.md", "packages/ui/src/help.blood", "site/src/pages/index.astro", "site/src/pages/llms.txt.ts", "site/src/content/docs/docs"];
const forbidden = [
  "on stdin",
  "no sync tables",
  "twenty commands",
  "locked by fixtures",
  "help [command]",
  "--verbose",
  "Fast native",
  "keys cached in",
  "intended to use mode",
  "keychain caching is enabled",
];

function walk(path, out) {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) walk(join(path, name), out);
  } else if (/\.(md|mdx|astro|ts|blood)$/.test(path)) {
    out.push(path);
  }
}

const files = [];
for (const root of roots) walk(root, files);
const violations = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, index) => {
    const lower = line.toLowerCase();
    for (const phrase of forbidden) {
      if (lower.includes(phrase.toLowerCase())) {
        violations.push(`${file}:${index + 1}: forbidden claim "${phrase}"`);
      }
    }
  });
}
if (violations.length > 0) {
  console.error("Documentation claims check failed:");
  for (const violation of violations) console.error(`  ${violation}`);
  process.exit(1);
}
console.log(`Documentation claims check passed (${files.length} files).`);
