import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const manifest = readFileSync("spikes/probes/fixtures/manifest.txt", "utf8").trim().split(/\r?\n/);
const errors = [];
for (const line of manifest) {
  const [rel, want] = line.split("|");
  let bytes;
  try {
    bytes = readFileSync(join("testdata/vault-v1", rel));
  } catch {
    errors.push(`missing fixture ${rel}`);
    continue;
  }
  const got = createHash("sha256").update(bytes).digest("hex");
  if (got !== want) errors.push(`fixture hash mismatch ${rel}`);
}
if (errors.length) {
  console.error("Fixture guard failed:");
  for (const error of errors) console.error(`  ${error}`);
  process.exit(1);
}
console.log(`Fixture guard passed (${manifest.length} files).`);
