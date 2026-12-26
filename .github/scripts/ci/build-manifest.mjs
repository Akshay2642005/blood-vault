#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
//  build-manifest — writes the single manifest that describes the built
//  vault binary: version, commit, toolchain, size, and SHA-256.
//
//  Env in : COMPONENT, VERSION, COMMIT, BUILT_AT, BLOOD_VERSION, ARTIFACT_PATH
//  Env out: MANIFEST_PATH (default build-manifest.json)
// ─────────────────────────────────────────────────────────────────────────────
import { createHash } from "node:crypto";
import { readFileSync, statSync, writeFileSync } from "node:fs";
import { basename } from "node:path";

const artifactPath = process.env.ARTIFACT_PATH || "./vault";
const manifestPath = process.env.MANIFEST_PATH || "build-manifest.json";

let stat;
try {
  stat = statSync(artifactPath);
} catch {
  console.error(`::error::artifact not found: ${artifactPath}`);
  process.exit(1);
}
if (!stat.isFile()) {
  console.error(`::error::artifact is not a file: ${artifactPath}`);
  process.exit(1);
}

const bytes = readFileSync(artifactPath);
const manifest = {
  component: process.env.COMPONENT || "vault",
  version: process.env.VERSION || "0.0.0-unknown",
  commit: process.env.COMMIT || "",
  built_at: process.env.BUILT_AT || new Date().toISOString(),
  toolchain: process.env.BLOOD_VERSION || "0.0.22",
  artifact: basename(artifactPath),
  size_bytes: bytes.length,
  sha256: createHash("sha256").update(bytes).digest("hex"),
};

writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(JSON.stringify(manifest, null, 2));
