# Upgrading from Go Vault

The Blood implementation keeps the schema version 1 database layout and crypto formats from Go Vault. You can open an existing vault with the same master password without changing the file or re encrypting values.

## Before you switch

1. Stop any running Go Vault commands.
2. Copy the database file and keep the copy offline.
3. Build the Blood binary with `blood build vault.main -o ./vault`.

Old files may contain `secret_tombstones` and `sync_runs` tables and sync columns on `secrets`. Blood never reads or writes those fields, so existing rows and tables stay intact.

Go Vault stored JSON configuration, tags, and metadata in BLOB columns for some rows. Blood selects those fields with `CAST(... AS TEXT)` so both old BLOB rows and new TEXT rows decode. Blood writes new values as TEXT and still creates the complete version 1 schema, including the legacy tables.

## What changed

- Postgres sync, sync commands, tombstones for sync, and role validation are removed.
- The binary uses Blood packages under `packages/` instead of the Go module.
- Commands keep the same names, aliases, and paths. Bug fixes include environment aliases on delete and version, secret version bumps on update and import overwrite, JSON escaping, masked JSON output until `--show`, deterministic ordering, dry run showing variable names only, and SQLite snapshot backup including WAL rows.
- Configuration still uses `~/.config/vault/config.yaml`. Only SQLite is accepted. Old sync keys are ignored.

## Check after upgrading

```sh
./vault --config ~/.config/vault/config.yaml list
./vault --config ~/.config/vault/config.yaml get myapp/development/API_KEY
./vault --config ~/.config/vault/config.yaml backup -o backup-after-upgrade.db
```

If a file has a schema version newer than 1, Blood stops with an upgrade error instead of changing it.

## Keychain unlock

The Blood version adds optional macOS Keychain caching for the vault key. Run `vault unlock` once to cache a session key. Touch ID is used when available and a cached master key exists; the master password remains the fallback. Run `vault lock` to clear the session key or `vault lock --forget` to clear the cached master key too. The database format and master password do not change.
