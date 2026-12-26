---
title: "Import & export"
description: "Move Vault secrets in and out with env, JSON, and YAML files, including format auto-detection, masking, metadata, overwrite, skip-error options, and examples."
---

`vault import` and `vault export` move plaintext secrets between Vault and env, JSON, or YAML files. File shapes stay compatible with Go-era Vault exports and imports.

:::danger
Export files contain plaintext secrets unless you pass `--mask`. Warned output, file permissions, and warnings reduce accidents but do not encrypt the file. Delete plaintext exports when you are done with them.
:::

## Formats and detection

| Format | Extensions detected | Flag value |
|---|---|---|
| Env | `.env` | `env` |
| JSON | `.json` | `json` |
| YAML | `.yaml`, `.yml` | `yaml` |

When `--format` is omitted, Vault detects the format from the file extension. If the extension is unknown, the command fails with a usage error (exit `2`) and asks you to pass `--format`.

## Export

```sh
vault export <project>/<environment> --output <file> [options]
vault export myapp/dev -o secrets.env
```

`--output` (or `-o`) is required. The project and environment must exist and contain at least one secret. Environment aliases work, so `dev` and `development` both resolve to the canonical environment.

### Export options

| Option | Behavior |
|---|---|
| `-o <file>`, `--output <file>` | Required destination path |
| `--format env\|json\|yaml` | Override extension detection |
| `--mask` | Replace every value with `********` |
| `--include-meta` | Add type, tags, and metadata to JSON or YAML; usage error with `env` |

Export writes the file atomically and then prints a summary with the secret count and path. An unmasked export prints:

```text
⚠ Warning: File contains unencrypted secrets!
  Protect this file and delete it when no longer needed.
```

A masked export prints a note that values are masked. Values never go to standard output.

### Export shapes

**Env**

```sh
# Exported from Vault
# Project: <project id>, Environment: development
# Warning: This file contains sensitive information

API_KEY=sk_live_example
QUOTED="value with spaces"
```

Values containing a space are wrapped in double quotes. Without `--include-meta` no metadata is available in env format, which is why `--include-meta` with `env` is rejected.

**JSON** without `--include-meta`:

```json
[
  {
    "key": "API_KEY",
    "value": "sk_live_example"
  }
]
```

**JSON** with `--include-meta`:

```json
[
  {
    "key": "API_KEY",
    "value": "sk_live_example",
    "type": "api_key",
    "tags": ["backend", "api"],
    "metadata": {"team": "backend"}
  }
]
```

**YAML** with `--include-meta`:

```yaml
- key: API_KEY
  value: sk_live_example
  type: api_key
  tags:
    - backend
    - api
  metadata:
    team: backend
```

With `--mask`, every `value` becomes `********`.

## Import

```sh
vault import <project>/<environment> <file> [options]
vault import myapp/staging secrets.env
```

The target project and environment must already exist, and the file is read before unlocking. Invalid paths, unknown formats, or unsupported `--format` values exit `2`; unreadable files and missing projects or environments exit `1`.

### Import options

| Option | Behavior |
|---|---|
| `--format env\|json\|yaml` | Override extension detection |
| `--overwrite` | Update existing keys, bumping their version and adding a version row |
| `--skip-errors` | Continue past invalid entries instead of aborting |

Without `--overwrite`, keys that already exist in the target environment are **skipped** and counted in the summary. With `--overwrite`, existing keys are updated through the normal versioning path.

Imported secrets are attributed to actor `import`.

### Input shapes

**Env files** use one `KEY=VALUE` per line:

```sh
# comment lines and blank lines are ignored
API_KEY=sk_live_example
DB_PASSWORD=super-secret
QUOTED="value with spaces"
```

- Blank lines and lines starting with `#` are skipped.
- Lines without `=` are skipped.
- Matching single or double quotes around a value are stripped.
- Imported env keys get type `generic` and no tags.

**JSON and YAML** must contain a top-level array of objects. Both are parsed with the YAML parser, so JSON arrays work:

```json
[
  {"key": "API_KEY", "value": "sk_live_example", "type": "api_key", "tags": ["backend"]},
  {"key": "DB_PASSWORD", "value": "super-secret"}
]
```

Each item requires `key` and `value`. Optional `type` defaults to `generic` and optional `tags` is a list. Structured import reads `key`, `value`, `type`, and `tags`; extra fields such as `metadata` are not imported.

### Error handling and summary

- Without `--skip-errors`, an invalid secret key or a failed create/update aborts the command with exit `1`.
- With `--skip-errors`, invalid or failing entries are counted as failed and remaining entries still run. If no entries were created or updated and failures occurred, the command exits `1` with `no valid secrets were imported`.
- On success Vault prints `Import complete:` with created, updated, skipped, and total counts. Updated and skipped lines appear only when their counts are non-zero.

## Round-trip example

```sh
vault export myapp/development -o dev.env --mask
vault import myapp/staging dev.env --overwrite
vault export myapp/development -o dev.json --include-meta
vault import myapp/staging dev.json --format json --skip-errors
```

`--mask` should not be used for an export you plan to import as real secrets: importing a masked file stores the literal mask string unless you later overwrite those values.

## Security notes

- Unmasked exports are plaintext. Keep them off shared directories and delete them after use.
- `--mask` replaces values with the fixed mask `********`, matching Go Vault's export shape.
- Export writes atomically; files are intended to be mode `0600` where the operating system supports it.
- Only `vault get --show` and `vault run` reveal stored secret values in normal operation. Export reveals them only because you explicitly asked for a plaintext file without `--mask`.
- An import of an unmasked export stores the plaintext values encrypted in SQLite.
