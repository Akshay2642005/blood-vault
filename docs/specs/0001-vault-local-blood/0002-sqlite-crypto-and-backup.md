# 0002. Local SQLite storage, crypto, backup, and import export

## Summary

Vault keeps one encrypted SQLite file as its local store and one optional local SQLite backup file. The Blood version keeps the existing schema version 1 layout and encryption format so a vault made by the Go version still opens and decrypts. Sync only tables stay untouched for file compatibility, but no Blood code reads or writes them.

## Context

The Go version stores all local data in one SQLite file with WAL journaling, foreign keys, and an FTS5 search index. Secret values are encrypted with AES-256-GCM under a key derived by Argon2id from the master password and a salt stored in `vault_metadata`. Existing users may have years of projects, environments, secret history, and backups in that format.

Sync added Postgres storage, tombstones, and sync history tables. With sync removed, those tables and types no longer serve a local workflow. The schema still needs room for old files and for a safe path back to the Go tool during the conversion window.

The current backup command copies the main database file while WAL mode may still hold recent pages in a side file. That can lose writes or produce a broken copy. The Blood version must make backup a real SQLite snapshot and make restore safe to retry.

## Requirements

**User stories**:

- As a Vault user, I want my existing encrypted vault to open in the Blood version so that I do not lose data when I upgrade.
- As a Vault user, I want backup and restore to produce and accept a consistent SQLite file so that a backup really protects my secrets.
- As a Vault user, I want import and export files to keep the same env, JSON, and YAML shapes so that my scripts keep working.
- As a Vault user, I want deletes and rotations to keep version history and search metadata correct so that lookups and audits do not drift.

**Acceptance criteria**:

- **AC-D1**: Opening a schema version 1 database made by the Go version succeeds, and unlocking with the correct master password succeeds. A wrong password returns a clear error and leaves the file unchanged.
- **AC-D2**: Key derivation uses Argon2id with time 3, memory 65536 KiB, threads 4, key length 32, and the 32 byte salt read from `vault_metadata.salt`. The stored auth hash is base64 of SHA-256 of the derived key and is compared in constant time.
- **AC-D3**: Secret values encrypt and decrypt as base64 of the 12 byte nonce followed by AES-256-GCM ciphertext with no additional authenticated data. The checksum is base64 of SHA-256 of the plaintext. A Go fixture decrypts in Blood, and a Blood written value decrypts in Go during the conversion window.
- **AC-D4**: A new database creates the same schema version 1 tables, columns, indexes, and FTS5 triggers as the Go version. Old files that also contain `secret_tombstones` and `sync_runs` remain usable. Blood code never reads or writes `secret_tombstones`, `sync_runs`, `sync_status`, or `last_synced_at`; those columns keep their defaults.
- **AC-D5**: Project and environment CRUD enforces foreign keys, unique names, and cascade delete. A new project gets `development`, `staging`, and `production`; production is protected. Deleting a project removes its environments, secrets, and versions.
- **AC-D6**: Secret create, update, delete, rotate, and version history work in one transaction. A successful update bumps `version` by one and adds a version row with the new version. Delete removes the secret and its version rows. A failed mutation rolls back all rows.
- **AC-D7**: Full text search finds secrets by key and tags through the FTS5 index and returns metadata only. It never decrypts values. Updates and deletes keep the index in step.
- **AC-D8**: Search rejects a missing FTS5 module at open with an actionable error instead of failing on the first query.
- **AC-D9**: Opening a database with `vault_metadata.version` above 1 fails with a clear upgrade error. An uninitialized database reports that `vault init` is needed.
- **AC-D10**: `vault backup` writes an encrypted SQLite snapshot that includes committed changes still in the WAL. The snapshot opens and unlocks with the same password and keeps the primary file open and usable. Backup output is mode `0600`, and `-o` accepts a file or an existing directory.
- **AC-D11**: `vault restore <file> --force` validates that the file is a readable Vault SQLite database, writes the current primary file to `<primary>.pre-restore`, replaces the primary file safely, reopens it, and unlocks and lists projects. Without `--force` it refuses and changes nothing. Any failure leaves the previous primary file usable.
- **AC-D12**: `vault import` and `vault export` keep env, JSON, and YAML shapes and auto detect format by extension. Overwrite import creates a valid new version without a uniqueness error. `--skip-errors` reports skipped rows, `--mask` masks exported values, and plaintext export warns clearly. Export files are mode `0600`.
- **AC-D13**: No local storage or configuration code starts a network client, opens a Postgres connection, or writes sync state. Legacy `storage.sync` and Postgres config keys are ignored without error.

## Options considered

### Option 1: Keep schema v1 and the Go crypto format

Keep the existing tables, columns, FTS triggers, and encryption layout. Add a Blood storage module that reads and writes them with the Blood SQLite package.

**Pros**:
- Existing vaults keep working with no migration step.
- The Go version can still read Blood written files during the conversion window.
- Compatibility tests can compare two implementations on the same fixtures.

**Cons**:
- The schema keeps unused sync columns and empty sync tables.
- The crypto format cannot change until a new schema version is designed.

### Option 2: Design a new Blood native schema and crypto format

Start with a fresh local schema, drop all sync fields and tables, and write a converter from old databases.

**Pros**:
- Cleaner schema with no sync remnants.
- Freedom to improve encryption metadata and versioning.

**Cons**:
- Requires a migration tool and a second compatibility path before first use.
- Risks silent data loss and blocks a direct comparison with the Go implementation.

### Option 3: Keep the Go storage binary as a helper

The Blood CLI calls the old Go binary for storage operations.

**Pros**:
- Fast to get a working CLI.
- Zero storage compatibility risk at first.

**Cons**:
- Ships two runtimes and two failure models.
- Defeats the purpose of converting the project to Blood.

## Decision

**Chosen option**: Option 1: Keep schema v1 and the Go crypto format.

Use the Blood `sql` and `sql.sqlite` packages (backed by `bsqlite`) for local storage. Keep the schema version 1 layout and crypto layout exactly. Remove all sync behavior from the Blood code base while leaving old tables and columns in place for file compatibility. Make backup and restore real SQLite snapshot operations.

## Rationale

The product is a local secrets manager, so the vault file is the asset users cannot afford to lose. Keeping schema v1 and the crypto format makes the Blood version a true drop in replacement and lets both implementations check each other during the port. The extra unused sync columns are a small cost compared with a risky one way migration. Fixing backup and import overwrite bugs is still possible inside this format.

## Feature design

**Data model**: Existing schema version 1, stored as `vault_metadata.version = 1`.

| Table | Key columns and rules | Local use |
|---|---|---|
| `vault_metadata` | `id` fixed to 1, `version`, `salt` base64, `auth_hash` base64, timestamps | Vault identity, salt, password check |
| `projects` | `id` primary key, `name` unique, `description`, `config` JSON, timestamps, creator | Project records |
| `environments` | `id` primary key, `project_id` FK cascade, `name`, `type`, `protected`, `requires_mfa`, unique `(project_id, name)` | Environment records |
| `secrets` | `id` primary key, `project_id` FK cascade, `environment`, `key`, `value` encrypted blob, `type`, `tags` JSON, `metadata` JSON, `version`, `previous_id` FK, timestamps, `expires_at`, `rotate_at`, `owner`, `checksum`; unique `(project_id, environment, key)` | Current secret rows |
| `secret_versions` | `id` primary key, `secret_id` FK cascade, `value` encrypted blob, `version`, creator, timestamp, checksum; unique `(secret_id, version)` | History rows |
| `secrets_fts` | FTS5 virtual table over key and tags, external content `secrets`, insert/update/delete triggers | Search metadata only |
| `secret_tombstones` | Legacy sync table | Never read or written by Blood code |
| `sync_runs` | Legacy sync table | Never read or written by Blood code |

Columns `secrets.sync_status` and `secrets.last_synced_at` stay in the schema with their defaults. Blood code does not alter them. Legacy indexes stay for compatibility.

**Storage interface**:

| Operation | Inputs | Outputs | Errors |
|---|---|---|---|
| `open` | database path, config | store handle with connection settings | path error, schema too new, missing FTS5 |
| `is_initialized` | store | bool | database read error |
| `create_vault` | password, clock, id generator | metadata row with salt and auth hash | already initialized, weak password |
| `unlock` | password | unlocked session | not initialized, wrong password |
| `projects` | none | project list | database error |
| `create_project` | name, description | project with default environments | duplicate name, invalid name |
| `delete_project` | name | deleted flag | not found, database error |
| `environments` | project | environment list | project not found |
| `list_secrets` | project, environment | secret metadata list | project or environment not found |
| `get_secret` | project, environment, key | decrypted secret | not found, decrypt failure |
| `set_secret` | secret fields, plaintext value, actor, clock | created or updated secret | invalid input, duplicate conflict |
| `delete_secret` | project, environment, key | deleted flag | not found |
| `rotate_secret` | project, environment, key, new value, options | updated secret with new version | not found, invalid value |
| `versions` | project, environment, key | version metadata list | not found |
| `search` | query, optional project, limit | metadata matches | invalid query, database error |
| `backup` | output path, clock | snapshot path and byte count | unwritable path, snapshot failure |
| `restore` | backup path, force | restore report | not forced, invalid backup, unlock check failure |
| `health` | none | status and schema version | closed handle, database error |

**Value sourcing**:

| Action | Value produced or displayed | Source |
|---|---|---|
| unlock | salt and auth hash | `vault_metadata.salt`, `vault_metadata.auth_hash` |
| unlock | derived key | Argon2id of entered password and stored salt with fixed parameters |
| encrypt | nonce | 12 random bytes from the crypto module random source |
| encrypt | ciphertext | AES-256-GCM of plaintext under derived key and nonce |
| encrypt | stored value | base64 of nonce followed by ciphertext |
| checksum | value checksum | base64 of SHA-256 of plaintext |
| set or rotate | new secret id | 16 random bytes in hex from the id generator |
| set or rotate | version | existing version plus one, or 1 for a new secret |
| set or rotate | timestamps | injected clock |
| set or rotate | actor | configured user name or current user from environment |
| backup | timestamped file name | injected clock and output directory |
| search and list | metadata fields | decrypted rows only for values requested with reveal, otherwise columns in `secrets` |
| show | expiry and rotation buckets | injected clock compared with `expires_at` and `rotate_at` |

**Key invariants**:

- Secret values and version values are stored encrypted and never logged.
- A write runs in one SQLite transaction and rolls back on any error.
- A secret's `version` and the highest version row always agree after create, update, rotate, or import.
- `projects.name` is unique after trimming and validation.
- `(project_id, environment, key)` is unique per secret.
- Search results carry metadata only.
- Backup never mutates the primary store. Restore never leaves a half replaced primary file.
- Sync columns are preserved but never updated by Blood code.

**Security model**:

All data access is local to the current operating system user. The master password is the only unlock secret and is never stored. Passwords, derived keys, plaintext secret values, and decrypted buffers are zeroized where the Blood runtime supports it. File reads and writes to the vault, backup, and export files use mode `0600` where the operating system allows it. Export is plaintext by explicit user command and warns before writing. The master password rules stay: at least 8 characters with an upper case letter, a lower case letter, a digit, and a special character.

**Configuration required**:

- `storage.primary.path`: path to the local SQLite vault file.
- `storage.primary.type`: only `sqlite` is accepted.
- `storage.backup.path`: optional default backup path.
- Legacy flat `storage.type` and `storage.path` keys still resolve to the primary path.
- Legacy `storage.sync.*` and Postgres fields are ignored.

**Critical test scenarios**:

- Compatibility: unlock and decrypt a frozen Go made database fixture, verifies **AC-D1**, **AC-D2**, **AC-D3**.
- Round trip: Blood creates a vault, the Go fixture tool unlocks and reads it, verifies **AC-D3**.
- Schema: open an old file with sync tables and a new file without sync code touching them, verifies **AC-D4**.
- Transactions: failed update leaves version and version rows unchanged, verifies **AC-D6**.
- Search: FTS trigger updates after create, update, and delete return metadata only, verifies **AC-D7**.
- Backup: write rows, do not checkpoint, run backup, open the backup and see the rows, verifies **AC-D10**.
- Restore failure: pass a corrupt backup and confirm the old primary still opens, verifies **AC-D11**.
- Import overwrite: import a file over existing keys and confirm versions increase without a unique error, verifies **AC-D12**.
- Local only: config with old sync keys loads and no network call occurs, verifies **AC-D13**.

## Build plan

1. Freeze Go compatibility fixtures: one initialized vault with projects, environments, secrets, versions, expired and rotating values, tags, and FTS rows; capture expected plaintext and checksums. Satisfies **AC-D1**, **AC-D2**, **AC-D3**.
2. Build the crypto module with Argon2id, auth hash, AES-GCM envelope, checksum, constant time compare, and zeroization. Satisfies **AC-D2**, **AC-D3**.
3. Build the SQLite module and schema bootstrapping for schema version 1, open checks, FTS5 detection, and legacy sync table tolerance. Satisfies **AC-D4**, **AC-D8**, **AC-D9**.
4. Implement project, environment, secret, version, and transaction operations with validation. Satisfies **AC-D5**, **AC-D6**.
5. Implement FTS search and metadata queries. Satisfies **AC-D7**.
6. Implement backup as a consistent SQLite snapshot and restore with `.pre-restore`, atomic replace, and unlock verification. Satisfies **AC-D10**, **AC-D11**.
7. Implement env, JSON, and YAML import and export with format detection, overwrite versioning, skip errors, mask, file permissions, and warnings. Satisfies **AC-D12**.
8. Wire local only configuration and prove legacy sync keys are ignored with no network dependency. Satisfies **AC-D13**.

## Consequences

**Positive**:
- Existing vault files keep working.
- Backup becomes safe under WAL mode.
- Import overwrite and delete environment alias bugs get fixed with tests.
- The storage package is small because Postgres and sync code are gone.

**Negative or tradeoffs**:
- Schema v1 keeps unused sync columns and tables, so the file is not perfectly minimal.
- Blood's crypto and SQLite libraries are pre-alpha and unaudited. Compatibility tests reduce risk but do not remove it.
- Keeping two implementations during the conversion window costs extra test work.

**Neutral**:
- Internal vault dump export and import used only by the old cross backend tests are not part of the local product.
- Export still writes plaintext by design, now with clearer warnings and tighter file permissions.
