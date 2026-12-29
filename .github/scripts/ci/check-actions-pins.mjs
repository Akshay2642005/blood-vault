import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

function walk(path, out) {
  const info = statSync(path);
  if (info.isDirectory()) {
    for (const name of readdirSync(path)) walk(join(path, name), out);
  } else if (/\.(yml|yaml)$/.test(path)) out.push(path);
}
const files = [];
walk(".github", files);
const errors = [];
const uses = /uses:\s*([^\s#]+)/g;
for (const file of files) {
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(uses)) {
    const ref = match[1];
    if (ref.startsWith("./") || ref.startsWith("docker://")) continue;
    if (!/^[^@]+@[0-9a-f]{40}$/.test(ref)) errors.push(`${file}: mutable action reference ${ref}`);
  }
  if (/raw\/HEAD|raw\.githubusercontent\.com\/[^/]+\/[^/]+\/(main|master|HEAD)/.test(text)) {
    errors.push(`${file}: references a mutable raw branch or HEAD`);
  }
}
if (errors.length) {
  console.error("Action pin check failed:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}
console.log(`Action pin check passed (${files.length} files).`);
