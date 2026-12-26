#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
//  guard-workspace — enforces the Blood workspace invariants from the Vault
//  migration specs (0001-workspace-and-modules.md, AC-W1..AC-W9, AC-W11).
//
//  Zero dependencies on purpose: deterministic on a cold runner, no install.
//
//  the guard reports a notice and passes. Once the workspace exists it checks:
//    - workspace.blood pins toolchain 0.0.22, members packages/*, no .Net
//    - package.lock and blood-lint.json exist and are valid
//    - the nine expected packages exist with unique vault.* names, v0.1.0,
//      only packages/vault declares the vault.main entry, no .Net / ffi /
//      Unsafe, no postgres / sync / tombstone member surface
//    - every package has at least one sibling *_tests.blood file
//    - packages/cli never calls sql.sqlite, bsqlite, or std.crypto directly
// ─────────────────────────────────────────────────────────────────────────────
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { basename, join, relative } from "node:path";

const root = process.argv[2] ?? ".";
const failures = [];
const passed = [];

const fail = (msg) => failures.push(msg);
const pass = (msg) => passed.push(msg);
const read = (relPath) => readFileSync(join(root, relPath), "utf8");

function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");
}

function walk(dir) {
  const out = [];
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) out.push(...walk(full));
    else out.push(full);
  }
  return out;
}

// ── workspace manifest guard ─────────────────────────────────────────────────
if (!existsSync(join(root, "workspace.blood"))) {
  console.log("::error::workspace.blood is missing — the workspace manifest guard cannot run.");
  process.exit(1);
}

// ── root workspace manifest ─────────────────────────────────────────────────
const workspace = stripComments(read("workspace.blood"));
if (!/members\s*:\s*\[[^\]]*["']packages\/\*["']/.test(workspace)) {
  fail('workspace.blood must declare members: ["packages/*"]');
}
if (!/toolchain\s*:\s*["']0\.0\.22["']/.test(workspace)) {
  fail('workspace.blood must pin toolchain "0.0.22"');
}
if (/\.Net\b/.test(workspace)) fail("workspace.blood grants or mentions .Net");
if (/\b(?:ffi|Unsafe)\b/.test(workspace)) {
  fail("workspace.blood mentions ffi or Unsafe");
}
if (!failures.length) {
  pass('workspace.blood pins toolchain "0.0.22", members ["packages/*"], and no .Net');
}

// ── lock file and lint config ───────────────────────────────────────────────
if (!existsSync(join(root, "package.lock"))) {
  fail("package.lock is missing");
} else {
  const lock = read("package.lock");
  if (!lock.trim()) fail("package.lock is empty");
  else if (!/0\.0\.22/.test(lock)) {
    fail("package.lock does not pin Blood packages/current toolchain to 0.0.22");
  } else {
    pass("package.lock pins Blood toolchain 0.0.22");
  }
}

if (!existsSync(join(root, "blood-lint.json"))) {
  fail("blood-lint.json is missing");
} else {
  try {
    JSON.parse(read("blood-lint.json"));
    pass("blood-lint.json is valid JSON");
  } catch (err) {
    fail(`blood-lint.json is not valid JSON: ${err.message}`);
  }
}

// ── nine member packages ────────────────────────────────────────────────────
const expected = new Map([
  ["domain", "vault.domain"],
  ["crypto", "vault.crypto"],
  ["config", "vault.config"],
  ["auth", "vault.auth"],
  ["store", "vault.store"],
  ["sqlite", "vault.sqlite"],
  ["ui", "vault.ui"],
  ["cli", "vault.cli"],
  ["vault", "vault"],
]);

const packagesDir = join(root, "packages");
if (!existsSync(packagesDir)) {
  fail("packages/ directory is missing");
} else {
  const dirs = readdirSync(packagesDir).filter((entry) =>
    statSync(join(packagesDir, entry)).isDirectory()
  );
  for (const dir of dirs) {
    if (!expected.has(dir)) {
      fail(`packages/${dir} is not one of the nine workspace members in the spec`);
    }
  }

  const seenNames = new Map();
  for (const [dir, expectedName] of expected) {
    const pkgDir = join(packagesDir, dir);
    if (!existsSync(pkgDir)) {
      fail(`packages/${dir} is missing`);
      continue;
    }
    const manifestPath = join(pkgDir, "package.blood");
    if (!existsSync(manifestPath)) {
      fail(`packages/${dir}/package.blood is missing`);
      continue;
    }

    const manifest = stripComments(read(`packages/${dir}/package.blood`));
    const nameMatch = manifest.match(/\bname\s*:\s*["']([^"']+)["']/);
    if (!nameMatch) {
      fail(`packages/${dir}/package.blood has no name`);
    } else {
      const name = nameMatch[1];
      if (name !== expectedName) {
        fail(`packages/${dir} is named ${name}, expected ${expectedName}`);
      }
      if (seenNames.has(name)) {
        fail(`duplicate package name ${name} in packages/${seenNames.get(name)} and packages/${dir}`);
      }
      seenNames.set(name, dir);
    }

    if (!/\bversion\s*:\s*["']0\.1\.0["']/.test(manifest)) {
      fail(`packages/${dir}/package.blood must declare version "0.1.0"`);
    }
    if (dir === "vault") {
      if (!/\bentry\s*:\s*["']vault\.main["']/.test(manifest)) {
        fail('packages/vault/package.blood must declare entry: "vault.main"');
      }
    } else if (/\bentry\s*:/.test(manifest)) {
      fail(`packages/${dir}/package.blood declares an entry; only packages/vault may be the binary`);
    }
    if (/\.Net\b/.test(manifest)) {
      fail(`packages/${dir}/package.blood declares or mentions .Net`);
    }
    if (/\b(?:ffi|Unsafe)\b/.test(manifest)) {
      fail(`packages/${dir}/package.blood mentions ffi or Unsafe`);
    }
    if (/\b(?:postgres|postgresql|sync|tombstone)\b/i.test(manifest)) {
      fail(`packages/${dir}/package.blood mentions a removed Postgres/sync/tombstone surface`);
    }
  }

  // ── sources: tests exist, no ffi/Unsafe, CLI stays off storage/crypto ─────
  for (const [dir] of expected) {
    const pkgDir = join(packagesDir, dir);
    if (!existsSync(pkgDir)) continue;

    const sourceFiles = walk(pkgDir).filter(
      (file) => file.endsWith(".blood") && basename(file) !== "package.blood"
    );
    if (!sourceFiles.some((file) => file.endsWith("_tests.blood"))) {
      fail(`packages/${dir} has no *_tests.blood file`);
    }

    for (const file of sourceFiles) {
      const rel = relative(root, file);
      const lines = stripComments(readFileSync(file, "utf8")).split(/\r?\n/);
      lines.forEach((line, idx) => {
        if (/\b(?:ffi|Unsafe)\b/.test(line)) {
          fail(`${rel}:${idx + 1} uses forbidden ffi or Unsafe`);
        }
        if (/\.Net\b/.test(line)) {
          fail(`${rel}:${idx + 1} uses forbidden .Net capability`);
        }
        if (dir === "cli" && /\b(?:sql\.sqlite|bsqlite|std\.crypto)\b/.test(line)) {
          fail(`${rel}:${idx + 1} calls storage/crypto directly from vault.cli`);
        }
      });
    }
  }
}

// ── report ──────────────────────────────────────────────────────────────────
for (const line of passed) console.log(`✅ ${line}`);
for (const line of failures) console.log(`::error::${line}`);

if (failures.length) {
  console.log(`\nWorkspace guard failed with ${failures.length} violation(s).`);
  process.exit(1);
}

console.log(`Workspace guard passed: ${expected.size} members checked.`);
