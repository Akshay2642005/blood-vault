#!/usr/bin/env node
// ─────────────────────────────────────────────────────────────────────────────
//  detect-changes — change detection, skip policy and component matrix.
//
//  Zero dependencies on purpose: no lockfile drift, no npm install in the
//  critical path, deterministic on a cold runner. It parses the documented
//  YAML subset used by .github/change-detection.yml (maps, lists, list-of-maps,
//  inline arrays, quoted scalars, booleans, comments).
//
//  Env in  : CONFIG, LABELS, DRAFT, EVENT, RANGE, FAIL_ON_UNMAPPED
//  Env out : GITHUB_OUTPUT
// ─────────────────────────────────────────────────────────────────────────────
import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

// ── minimal YAML subset parser ───────────────────────────────────────────────
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === '"' || c === "'") {
      quote = c;
    } else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i);
    }
  }
  return line;
}

function parseScalar(raw) {
  const v = raw.trim();
  if (!v) return null;
  if (v === "true") return true;
  if (v === "false") return false;
  if (v === "null" || v === "~") return null;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if (v.startsWith("[") && v.endsWith("]")) {
    const inner = v.slice(1, -1).trim();
    if (!inner) return [];
    return inner.split(",").map((s) => parseScalar(s));
  }
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    return v.slice(1, -1);
  }
  return v;
}

function parseYaml(text) {
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = stripComment(raw);
    if (!line.trim()) continue;
    lines.push({ indent: line.match(/^ */)[0].length, text: line.trim() });
  }
  let i = 0;

  function parseBlock(indent) {
    return lines[i]?.text.startsWith("- ") ? parseList(indent) : parseMap(indent);
  }

  function parseMap(indent) {
    const out = {};
    while (i < lines.length && lines[i].indent === indent && !lines[i].text.startsWith("- ")) {
      const entry = lines[i].text;
      const colon = entry.indexOf(":");
      if (colon === -1) { i++; continue; }
      const key = entry.slice(0, colon).trim();
      const rest = entry.slice(colon + 1).trim();
      i++;
      if (rest) {
        out[key] = parseScalar(rest);
      } else if (i < lines.length && lines[i].indent > indent) {
        out[key] = parseBlock(lines[i].indent);
      } else if (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith("- ")) {
        out[key] = parseList(indent);
      } else {
        out[key] = null;
      }
    }
    return out;
  }

  function parseList(indent) {
    const out = [];
    while (i < lines.length && lines[i].indent === indent && lines[i].text.startsWith("- ")) {
      const rest = lines[i].text.slice(2).trim();
      const looksLikeMap = /^[A-Za-z0-9_.-]+\s*:(\s|$)/.test(rest);
      if (looksLikeMap) {
        // "- key: value" followed by sibling keys at indent + 2
        const colon = rest.indexOf(":");
        const key = rest.slice(0, colon).trim();
        const value = rest.slice(colon + 1).trim();
        const obj = {};
        obj[key] = value ? parseScalar(value) : null;
        i++;
        if (i < lines.length && lines[i].indent > indent) {
          const nested = parseMap(lines[i].indent);
          Object.assign(obj, nested);
        }
        out.push(obj);
      } else {
        out.push(parseScalar(rest));
        i++;
      }
    }
    return out;
  }

  return parseBlock(0);
}

// ── glob → RegExp (** and * are path-aware) ──────────────────────────────────
const REGEX_SPECIAL = "\\^$.|+()[]{}";
function globToRegExp(glob) {
  let re = "";
  for (let i = 0; i < glob.length; i++) {
    const c = glob[i];
    if (c === "*") {
      if (glob[i + 1] === "*") {
        if (glob[i + 2] === "/") { re += "(?:.*/)?"; i += 2; }
        else { re += ".*"; i += 1; }
      } else {
        re += "[^/]*";
      }
    } else if (c === "?") {
      re += "[^/]";
    } else if (REGEX_SPECIAL.includes(c)) {
      re += "\\" + c;
    } else {
      re += c;
    }
  }
  return new RegExp("^" + re + "$");
}

const matcher = (glob) => {
  const re = globToRegExp(glob);
  return (file) => re.test(file);
};
const matchesAny = (globs = [], file) => globs.some((g) => matcher(g)(file));

// ── inputs ───────────────────────────────────────────────────────────────────
const configPath = process.env.CONFIG || ".github/change-detection.yml";
const labels = (process.env.LABELS || "")
  .split(",")
  .map((s) => s.trim().toLowerCase())
  .filter(Boolean);
const isDraft = String(process.env.DRAFT || "false").toLowerCase() === "true";
const range = process.env.RANGE || "HEAD~1..HEAD";
const failOnUnmapped = String(process.env.FAIL_ON_UNMAPPED || "true").toLowerCase() === "true";

const config = parseYaml(readFileSync(configPath, "utf8"));

// ── changed files ────────────────────────────────────────────────────────────
let changed = [];
try {
  changed = execFileSync("git", ["diff", "--name-only", "--diff-filter=ACMR", range], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  })
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
} catch (err) {
  console.log(`::warning::git diff failed for range ${range}: ${err.message}`);
}

const has = (...names) => names.some((n) => labels.includes(n));

// ── 1. label overrides ───────────────────────────────────────────────────────
let runCi = changed.length > 0;
let runSecurity = runCi;
let deployable = runCi;
let reason = runCi ? "changes detected" : "no changed files in range";
let shortcircuit = "";

if (has("ci:skip")) {
  runCi = false; runSecurity = false; deployable = false;
  reason = "label:ci:skip — pipeline skipped by maintainer";
  shortcircuit = "label:ci:skip";
} else if (has("ci:security-only")) {
  runCi = false; runSecurity = true; deployable = false;
  reason = "label:ci:security-only — security jobs only";
  shortcircuit = "label:ci:security-only";
} else if (has("ci:full")) {
  reason = "label:ci:full — all short-circuits overridden";
} else if (isDraft) {
  runCi = false; runSecurity = false; deployable = false;
  reason = "draft PR — validation deferred until ready for review (use ci:full to force)";
  shortcircuit = "draft";
}

// ── 2. short-circuit rules (only when not already decided) ───────────────────
if (runCi && !has("ci:full") && changed.length > 0) {
  for (const rule of config.shortcircuit || []) {
    const globs = rule["all-changed-match"] || [];
    if (globs.length && changed.every((f) => matchesAny(globs, f))) {
      runCi = false; runSecurity = false; deployable = false;
      shortcircuit = rule.id;
      reason = rule.reason || `short-circuit:${rule.id}`;
      break;
    }
  }
}

// ── 3. deploy suppression labels ─────────────────────────────────────────────
if (has("deploy:skip") && deployable) {
  deployable = false;
  reason += " · label:deploy:skip — deployment suppressed";
}
if (has("deploy:freeze") && deployable) {
  deployable = false;
  reason += " · label:deploy:freeze — release freeze";
}

// ── 4. component matching ────────────────────────────────────────────────────
const allComponents = Object.entries(config.components || {}).map(([id, spec]) => ({
  id,
  ...spec,
}));

const matched = allComponents.filter((c) =>
  changed.some((f) => matchesAny(c.paths || [], f))
);
const deployableComponents = matched.filter((c) => c.deployable !== false);

// ── 5. unmapped detection (ignored paths excluded) ───────────────────────────
const ignoreGlobs = config.ignore || [];
const unmapped = changed.filter(
  (f) => !matchesAny(ignoreGlobs, f) && !allComponents.some((c) => matchesAny(c.paths || [], f))
);

// ── 6. outputs ───────────────────────────────────────────────────────────────
const matrix = {
  include: deployableComponents.map((c) => ({
    component: c.id,
    stack: c.stack || "node",
    owner: c.owner || "",
    healthcheck: c.healthcheck || "/healthz",
    environments: (c.environments || ["dev"]).join(","),
    rollback: c.rollback || "previous-digest",
  })),
};

const outputs = {
  "run-ci": String(runCi),
  "run-security": String(runSecurity),
  deployable: String(deployable),
  components: deployableComponents.map((c) => c.id).join(","),
  matrix: JSON.stringify(matrix),
  reason,
  shortcircuit,
  labels: labels.join(","),
  unmapped: unmapped.join("\n"),
  "changed-count": String(changed.length),
  "matched-all": matched.map((c) => c.id).join(","),
  "changed-files": changed.join("\n"),
};

const outFile = process.env.GITHUB_OUTPUT;
if (outFile) {
  const body = Object.entries(outputs)
    .map(([k, v]) => `${k}<<EOF_OUT\n${v}\nEOF_OUT`)
    .join("\n");
  appendFileSync(outFile, body + "\n");
}

// console visibility for local runs
console.log(JSON.stringify({ ...outputs, "changed-files": changed }, null, 2));

if (failOnUnmapped && unmapped.length) {
  console.log(
    `::error::${unmapped.length} changed file(s) are not owned by any component in ${configPath}. ` +
    `Add a component or an ignore rule, otherwise the change ships untested and undeployed.`
  );
  process.exit(1);
}
