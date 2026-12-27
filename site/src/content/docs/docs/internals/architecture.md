---
title: "Architecture"
description: "See how Vault is organized as a nine-package Blood workspace: entry flow, package capabilities, storage schema, mutation paths, and crypto boundaries."
---

Vault is a Blood workspace at the repository root with nine member packages under `packages/*`. `workspace.blood` pins the toolchain to `0.0.22`, and `package.lock` pins the official Blood packages `yaml`, `sql`, `sql.sqlite`, and `bsqlite`.

## Workspace layout

```text
workspace.blood
package.lock
blood-lint.json
migrations/
  0001_schema.sql
  0002_search.sql
packages/
  domain/   vault.domain   models, enums, validators, aliases
  crypto/   vault.crypto   Argon2id, AES GCM, SHA-256, base64, random tokens
  config/   vault.config   YAML config loading and path expansion
  auth/     vault.auth     password rules, no-echo prompt, Keychain, Touch ID
  store/    vault.store    schema migrations, SQL repository, secrets, search, versions
  sqlite/   vault.sqlite   backup, restore, SQLite and vault file validation
  ui/       vault.ui       pure terminal renderer, palette, sanitizer, help text
  cli/      vault.cli      parser, dispatch, command handlers, transfer, child run
  vault/    vault          binary entry, config pre-scan, live layer wiring
```

## Package responsibilities and capabilities

| Package        | Role                                                                                                          | Declared capabilities                                                          |
| -------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| `vault.domain` | Pure models, validators, environment aliases, default environments                                            | none                                                                           |
| `vault.crypto` | Argon2id key derivation, AES-256-GCM sealing, SHA-256 checksums, auth hashes, random hex and base64 tokens    | `.Random`                                                                      |
| `vault.config` | YAML parsing, defaults, legacy flat keys, tilde expansion, local-only validation                              | `.Fs`, `.Env`                                                                  |
| `vault.auth`   | Password policy, `PasswordPrompt` service with live no-echo prompt, Keychain and Touch ID helpers             | `.Stdio`, `.Tty`, `.Process`, `.Env`, `.Fs`                                    |
| `vault.store`  | Migrations, project/environment/secret/version SQL operations, FTS search, JSON helpers                       | `.Clock`, `.Random`, `.Fs`                                                     |
| `vault.sqlite` | SQLite header and vault detection, WAL checkpoint, backup, restore and pre-restore copy                       | `.Clock`, `.Random`, `.Fs`, `.Stdio`                                           |
| `vault.ui`     | Pure renderer: help, errors, success lines, secret views, lists, dashboard, diff, dry run, palette, sanitizer | none                                                                           |
| `vault.cli`    | Strict option parser, command dispatch, handlers, env/JSON/YAML transfer, `run` child process                 | `.Clock`, `.Random`, `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Process`, `.Scheduler` |
| `vault`        | Binary entry, early exits, config pre-scan, migrations, live `provide` stack                                  | `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Clock`, `.Random`, `.Process`, `.Scheduler` |

No package requests `.Net`. There is no FFI or `std.Unsafe`. Only `packages/vault` composes live services; libraries receive services through Blood `needs`, and tests replace them with in-memory SQLite, in-memory files, fixed clocks, fixed environments, captured stdio, and scripted prompts.

## Startup and dispatch flow

1. `vault.main` reads arguments and calls `early_exit`. Before touching config or storage it handles no arguments (help to stderr, exit `2`), `--version` / `-V`, `--help` / `-h`, `help`, and `completion` as the first argument.
2. It pre-scans `--config` from arguments and loads YAML configuration through `vault.config.load`.
3. It validates that primary and backup storage are local SQLite (`validate_local_only`).
4. It resolves the migrations directory (env override, local checkout, installed share path, fallback).
5. Inside a `provide` block it wires live clock, random, filesystem, environment, stdio, TTY, process, SQLite at the primary path, live password prompt, and task pool.
6. It applies all `.sql` files from the migrations directory in sorted filename order.
7. It dispatches to `vault.cli.dispatch`, which parses global options and runs one command handler.
8. Handlers use `vault.store` for data, `vault.sqlite` for backup and restore, `vault.crypto` through store, and `vault.ui` for all rendered output.

`vault.main` maps errors to exit codes: usage errors to `2`, runtime failures to `1`, success to `0`. Every error line is printed as `vault: <message>` to standard error.

## Storage schema

Migrations live in `migrations/` and are idempotent (`CREATE TABLE IF NOT EXISTS`, `CREATE VIRTUAL TABLE IF NOT EXISTS`, `CREATE TRIGGER IF NOT EXISTS`).

### `0001_schema.sql`

- `vault_metadata`: singleton row `id = 1` with schema `version`, base64 `salt`, base64 `auth_hash`, timestamps
- `projects`: primary key `id`, unique `name`, optional `description` and JSON `config`, timestamps, creator
- `environments`: primary key `id`, project foreign key with cascade delete, `name`, `type`, `protected`, `requires_mfa`, unique `(project_id, name)`
- `secrets`: primary key `id`, project foreign key with cascade delete, `environment`, `key`, encrypted `value` blob, `type`, `tags` JSON, `metadata` JSON, `version`, `previous_id`, timestamps, `expires_at`, `rotate_at`, `owner`, `checksum`, legacy sync columns, unique `(project_id, environment, key)`
- `secret_versions`: primary key `id`, secret foreign key with cascade delete, encrypted `value` blob, `version`, creator, timestamp, `checksum`, unique `(secret_id, version)`
- Legacy sync tables `secret_tombstones` and `sync_runs`, plus compatibility indexes

Blood never reads or writes `secret_tombstones`, `sync_runs`, `secrets.sync_status`, or `secrets.last_synced_at`. New databases create the same schema version 1 shape, including those legacy objects, so old and new files remain interchangeable.

### `0002_search.sql`

Creates the `secrets_fts` FTS5 virtual table with external content `secrets` over `project_id`, `environment`, `key`, and `tags`, plus `AFTER INSERT`, `AFTER DELETE`, and `AFTER UPDATE` triggers that keep the index in sync. Plaintext secret values are never indexed.

### Legacy BLOB compatibility

Go-era rows may store JSON `description`, `config`, `tags`, and `metadata` as BLOBs. Blood selects those columns with `CAST(... AS TEXT)` so both old BLOB rows and new TEXT rows decode. New writes use TEXT.

## Command data flow

### Unlock path

`unlock_prompt` in `vault.cli`:

1. Loads the cached session key for the expanded primary path from the macOS Keychain.
2. Validates it with `vault.store.unlock_with_key` against `vault_metadata.auth_hash`.
3. On failure, requires a terminal for the no-echo password prompt, calls `vault.store.unlock`, and caches master and session keys best effort.

`vault unlock` adds Touch ID using a cached master key before falling back to the password flow. `vault lock` clears the session key; `--forget` clears the master key too.

### Secret writes

- `set` validates the path, key, type, tags, and durations; creates a missing project (validation and default environments in `vault.store.create_project`); requires the environment; then calls `create_secret` or `update_secret`.
- `create_secret` encrypts the plaintext with AES-256-GCM, computes the SHA-256 checksum, inserts the secret with version `1`, and inserts the matching version row.
- `update_secret` keeps metadata when options are omitted, encrypts the new value, increments version, and inserts a new version row.
- `rotate_secret` generates `length` random bytes as standard padded base64 or uses the explicit value, then calls `update_secret`.
- `delete_secret` deletes the secret row; `secret_versions` rows disappear through the foreign-key cascade.
- `delete_project` deletes the project row; environments, secrets, and versions cascade.

### Metadata reads

`list`, `search`, `show`, and `diff` operate on secret metadata columns and FTS rows without decrypting values. `get` decrypts one value. `version` reads history rows and the CLI renders only version, timestamp, actor, and checksum.

### Backup and restore

`vault.sqlite.backup_to` executes `PRAGMA wal_checkpoint(TRUNCATE)`, reads the primary file, and writes atomically to the destination. `restore_files` requires force, validates the SQLite header and presence of `vault_metadata`, saves an existing primary to `<primary>.pre-restore`, then writes the backup atomically over the primary.

## Crypto module

Parameters are fixed for byte compatibility with Go Vault:

| Operation         | Implementation                                                                                                                    |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Key derivation    | Argon2id, memory `65536` KiB, time `3`, parallelism `4`, output `32` bytes; salt `32` random bytes                                |
| Auth hash         | Base64 of SHA-256 of derived key; verified with constant-time comparison                                                          |
| Value encryption  | AES-256-GCM with random 12-byte nonce, no additional authenticated data; stored as base64 of nonce followed by ciphertext and tag |
| Checksum          | Base64 of SHA-256 of plaintext                                                                                                    |
| Random generation | `std.sys.Random` bytes, hex IDs (16 bytes), standard padded base64 tokens                                                         |
| Wipe              | `vault.crypto.wipe` zeroizes byte buffers where supported                                                                         |

Failed decrypts, invalid base64, short ciphertexts, wrong key sizes, and checksum mismatches return typed errors without plaintext.

## Terminal UI module

`vault.ui` has no service dependencies. It owns:

- A RepoLint-style truecolor palette for error, warning, note, ok, bold, dim, rail, and label
- `paint` wrapping text in SGR codes with `\x1b[0m` reset, or returning plain text when color is off
- `clean_inline` sanitizing every user-controlled field
- Renderers for help, secret detail, secret lists, project and environment lists, version history, search, dashboard, diff, import summary, export note, backup, restore, and run dry run

Command handlers pass view data to these renderers and print once.

## Keychain and Touch ID module

`packages/auth/src/keychain.blood` uses `/usr/bin/security` for generic password items (`vault.master`, `vault.session`, account = primary vault path) and `/usr/bin/swiftc` to compile a small LocalAuthentication helper under `~/.cache/vault/`. Both are disabled through environment flags for tests and automation.

## Design constraints

- No package requests `.Net`; there is no network capability anywhere in the workspace.
- SQL lives in `vault.store`; CLI handlers contain no SQL, crypto, or config parsing.
- Pure `vault.ui` and `vault.domain` modules take no services.
- Schema version 1 and Go crypto envelopes are frozen; changes require a new decision and migration.
- Official Blood packages and toolchain are pre-alpha and unaudited.

For test layout and verification see [Testing](/docs/internals/testing), and for the full trust discussion see [Security model](/docs/internals/security).
