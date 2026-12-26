---
title: "Backup & restore"
description: "Create consistent encrypted SQLite backups of your Vault database, restore them with pre-restore copies and validation, and follow safe backup practices."
---

Vault backups are local encrypted SQLite files. Because secret values are already encrypted in the database, a backup protects your data without exposing plaintext secrets. You still need the master password that belonged to the backup to read its contents.

## Create a backup

```sh
vault backup
vault backup -o backup.db
vault backup -o ~/Backups/
vault backup --output /Volumes/USB/vault-backup.db
```

`backup` requires an initialized vault and does **not** prompt for the master password. It:

1. Runs `PRAGMA wal_checkpoint(TRUNCATE)` so committed rows still in the write-ahead log are folded into the main database file.
2. Reads the encrypted primary SQLite file.
3. Writes the bytes atomically to the destination.

The backup keeps the primary database open and usable. Nothing is decrypted or printed.

### Choosing the destination

| Invocation | Destination behavior |
|---|---|
| `-o /path/file.db` | Writes to that file |
| `-o /path/existing-dir` | Writes `/path/existing-dir/vault-backup-YYYYMMDD-HHMMSS.db` |
| `-o /path/dir/` | Ends with `/` (or `\`), so writes that directory plus a generated backup filename; the directory must already exist |
| No `-o` | Uses `storage.backup.path` from config; default `~/.local/share/vault/vault.backup.db` |

Tilde `~` paths are expanded. The generated name uses the current clock in the form `vault-backup-20261226-160102.db`. An output ending in `/` must point to a directory that already exists.

On success Vault prints `✓ Backup written to <path>`.

```sh
vault backup -o backup.db
# ✓ Backup written to backup.db
```

## Restore a backup

```sh
vault restore backup.db --force
vault restore ~/Backups/vault-backup-20261226-160102.db --force
```

Restore requires `--force`. Without it, Vault refuses with `vault: restore requires --force` and exits `1` without touching the primary file.

### Restore behavior

1. Expands `~` in the backup path and verifies the file exists.
2. Reads the file and checks that it starts with the SQLite header (`SQLite format 3` followed by a NUL byte) and contains the `vault_metadata` marker. Missing or invalid files fail with exit `1`.
3. If the primary file exists, writes its current bytes atomically to `<primary>.pre-restore`.
4. Writes the backup bytes atomically to the primary path.

It prints `✓ Restored vault from <path>`.

The restore command does not ask for a password. The next command that opens the restored database prompts for the master password that belonged to that backup. Cached Keychain keys for the primary path are validated against the restored vault's auth hash, so keys from the previous vault are rejected and fall through to the password prompt.

:::caution
Restore replaces the configured primary database with the backup file. Stop other Vault commands while restoring, and keep the `.pre-restore` copy until you have confirmed the restored vault unlocks and contains the expected projects.
:::

## Safe restore workflow

1. Create a fresh backup of your current vault:

   ```sh
   vault backup -o backup-before-restore.db
   ```

2. Restore the desired backup:

   ```sh
   vault restore ~/Backups/vault-backup-20261226-160102.db --force
   ```

3. Check that the restored vault opens with its master password and lists what you expect:

   ```sh
   vault list
   vault get myapp/development/API_KEY
   ```

4. If something is wrong, restore the pre-restore copy:

   ```sh
   vault restore ~/.local/share/vault/vault.db.pre-restore --force
   ```

   Restore reads the source file before writing the new `.pre-restore`, so restoring `<primary>.pre-restore` directly works. Copy it elsewhere first if you want to keep a separate backup.

## Backing up with a custom config

If you use a custom configuration file, pass `--config` so Vault backups and restores the right database:

```sh
vault --config ~/.config/vault/work.yaml backup -o work-backup.db
vault --config ~/.config/vault/work.yaml restore work-backup.db --force
```

The default backup path also comes from that config file.

## What a backup contains

- The complete encrypted Vault SQLite database, including schema version 1 tables, legacy sync tables if present, FTS5 index, projects, environments, secrets, and version history.
- No plaintext secrets and no master password or derived key.
- No WAL sidecar or SHM files; the checkpoint has already merged committed WAL rows into the main file.

An export created with `vault export` is **not** a backup. It is plaintext (unless masked), contains only one environment's secrets, and cannot restore the vault schema or version history.

## Good practices

- Back up before risky changes such as imports with `--overwrite`, project deletion, or upgrades.
- Store backups on a local or approved removable medium; Vault performs no network uploads and has no cloud backup feature.
- Keep more than one backup generation so a bad restore source does not become your only copy.
- Test restores against a temporary config or temporary vault path rather than your live vault when validating a backup process.
- Remember that a backup without its master password is unrecoverable.

## Exit codes and common failures

| Situation | Exit code |
|---|---|
| Backup written or restore succeeded | `0` |
| Vault not initialized, backup write failure, failed backup read | `1` |
| Restore without `--force` | `1` |
| Backup file missing or not a Vault SQLite database | `1` |
| Restore I/O failure | `1` |
| Unknown option or extra operand | `2` |
