---
title: "Upgrading from Go Vault"
description: "Move an existing Go Vault database to the Blood binary without migration or re-encryption, review intentional CLI changes, and verify the switch safely."
---

The Blood implementation keeps the schema version 1 database layout and crypto formats from Go Vault. You can point it at an existing vault with the same master password without changing the file or re-encrypting values.

## Before you switch

1. Stop any running Go Vault commands.
2. Copy the database file and keep the copy offline.
3. Install or build the Blood binary. See [Installation](/docs/start/installation).
4. Optionally point `--config` at your existing `~/.config/vault/config.yaml` to confirm Vault reads it.

Old files may contain `secret_tombstones` and `sync_runs` tables and sync columns on `secrets`. Blood never reads or writes those fields, so existing rows and tables stay intact. New Blood databases also create the complete schema version 1 shape, including legacy sync tables and columns.

Go Vault stored JSON configuration, tags, and metadata in BLOB columns for some rows. Blood selects those fields with `CAST(... AS TEXT)` so both old BLOB rows and new TEXT rows decode. Blood writes new values as TEXT.

## What changed

- Postgres storage, sync commands, the sync engine, tombstones for sync, sync runs, and storage role validation are removed. There is no network capability in the workspace.
- The binary is built from Blood packages under `packages/` with Blood toolchain `0.0.22`; the Go module is gone from the workspace.
- Commands keep the same names, aliases, and path shapes.
- Configuration still uses `~/.config/vault/config.yaml`. Only SQLite is accepted; old sync and Postgres keys are ignored without error.
- Optional macOS Keychain caching and Touch ID unlock are added.

Intentional fixes that can affect existing scripts:

| Area | Change |
|---|---|
| `get --json` | Properly escapes JSON and masks the value unless `--show` is also passed |
| `set`, `rotate`, import overwrite | Bump versions and insert valid version rows |
| `delete`, `version` | Normalize environment aliases `dev`, `stage`, `prod` |
| `search` | Backend errors exit `1`; deterministic ordering; `--all` conflicts with `--project`; `--limit` applies with a deterministic note |
| `list`, `search` empty results | Print a short message and exit `0` |
| `run` | Only `--dry-run` before `--` is a Vault option; dry run lists names only; child exit status is returned exactly, with `128 + signal` for signal deaths |
| `import` | Existing keys without `--overwrite` are skipped and reported; with `--overwrite` they are updated and versions bump |
| `backup` | Runs `PRAGMA wal_checkpoint(TRUNCATE)` before copying so committed WAL rows are included |
| `restore` | Requires `--force`, validates a Vault SQLite file, saves `<primary>.pre-restore`, and replaces atomically |
| `delete` | No sync tombstone is written |
| New commands | `unlock`, `lock`, and `register` for macOS Keychain and Touch ID session caching |

`vault sync` and Postgres configuration no longer exist. Do not include removed commands or keys in automation that runs after the switch.

## Switch steps

Run the Blood binary against your vault:

```sh
vault --config ~/.config/vault/config.yaml list
vault --config ~/.config/vault/config.yaml get myapp/development/API_KEY
vault --config ~/.config/vault/config.yaml backup -o backup-after-upgrade.db
```

Check a few projects, environment aliases (`dev`, `stage`, `prod`), a secret with history, search, and an export if your scripts depend on those shapes.

If a database has `vault_metadata.version` greater than `1`, Blood refuses to use it with a runtime error instead of modifying the file.

## Keychain unlock after upgrade

The Blood version adds optional macOS Keychain caching. Run `vault unlock` once (or `vault register`) to cache a session key:

```sh
vault unlock
```

Touch ID is used when available and a cached master key exists; the master password remains the fallback. Run `vault lock` to clear the session key or `vault lock --forget` to clear the cached master key too. The database format and master password do not change.

If you do not want Keychain caching, export `VAULT_NO_KEYCHAIN=1` or `VAULT_NO_TOUCH_ID=1` for tests and automation.

## Rollback

Because schema version and crypto bytes do not change, rollback is a binary swap plus backup restore, not a data conversion:

- Keep the Go Vault binary or release available while switching.
- If something looks wrong, stop Vault, restore your last verified backup with `vault restore <backup> --force` (or put the backup copy back in place), and keep the failed vault copy for diagnosis.
- The Go binary can still read Blood-written schema version 1 files that do not rely on new Keychain behavior, since Keychain caching lives outside the database.
- No automatic data change is applied in either direction.

## After switching

- Delete temporary exports and keep backups offline.
- Use `vault backup` before risky operations.
- Note that `restore` requires `--force`; without it the command changes nothing and exits `1`.
- If you use a custom config, remember `--config` on every command.

For the compatibility contract and fixture details see [Compatibility](/docs/internals/compatibility).
