# Architecture

Vault is a Blood workspace at the repository root. `workspace.blood` pins the toolchain to `0.0.22` and lists `packages/*` as members. `package.lock` pins the official `yaml`, `sql`, `sql.sqlite`, and `bsqlite` packages.

## Packages

| Package | Name | Role | Capabilities |
|---|---|---|---|
| `packages/domain` | `vault.domain` | Models, enums, validators, environment aliases, defaults | none |
| `packages/crypto` | `vault.crypto` | Argon2id, AES GCM, SHA 256, base64, checksums, random tokens | `.Random` |
| `packages/config` | `vault.config` | YAML config loading, legacy storage keys, tilde expansion | `.Fs`, `.Env` |
| `packages/auth` | `vault.auth` | Password rules and no echo prompt service | `.Stdio`, `.Tty` |
| `packages/store` | `vault.store` | Schema migrations, SQL repository, encrypted secret operations, search, versions | `.Clock`, `.Random`, `.Fs` |
| `packages/sqlite` | `vault.sqlite` | SQLite backup, restore, header and vault validation | `.Clock`, `.Random`, `.Fs`, `.Stdio` |
| `packages/ui` | `vault.ui` | Pure terminal renderer and truecolor palette | none |
| `packages/cli` | `vault.cli` | Strict parser, dispatch, command handlers, transfer formats, child process | `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Process`, `.Clock`, `.Random`, `.Scheduler` |
| `packages/vault` | `vault` | Binary entry, config pre scan, migrations, live layer wiring | `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Process`, `.Clock`, `.Random`, `.Db`, `.Scheduler` |

No package requests `.Net`. Only `packages/vault` composes live services. Library packages take services through `needs` and tests replace them with memory SQLite, in memory files, fixed clock, fixed environment, captured stdio, and scripted password prompts.

## Data and control flow

1. `vault.main` handles help, version, and completion before touching storage.
2. It loads YAML configuration and resolves the primary SQLite path, honoring legacy flat keys.
3. It provides live clock, random, filesystem, environment, stdio, TTY, process, SQLite, password prompt, and task pool layers.
4. It applies SQL files from `migrations/` in sorted order. The scripts are idempotent and keep schema version 1, including legacy sync tables for compatibility.
5. `vault.cli.dispatch` parses global options, then runs one command handler.
6. Handlers use `vault.store` for data and `vault.ui` for output. Store operations encrypt and decrypt with `vault.crypto`.
7. `vault run` decrypts secrets only to build the child environment and returns the child status.

## Storage and crypto

The database has `vault_metadata`, `projects`, `environments`, `secrets`, `secret_versions`, `secret_tombstones`, `sync_runs`, and the `secrets_fts` FTS5 virtual table with insert, update, and delete triggers. Blood ignores the sync tables. Search reads metadata only and never decrypts values.

Password keys use Argon2id with 3 iterations, 65536 KiB memory, 4 lanes, and a 32 byte output from a 32 byte salt. The auth hash is base64 SHA 256 of the key. Values use AES 256 GCM with a 12 byte nonce stored before the ciphertext and tag; the whole envelope is base64. Checksums are base64 SHA 256 of plaintext. These bytes match Go Vault.

## Module depth

- `vault.store` hides SQL row decoding, BLOB compatibility casts, transactions, encryption, and version bookkeeping behind domain operations.
- `vault.ui` is a pure renderer with one palette and sanitizer, so terminal security and layout are tested without storage.
- `vault.auth` hides terminal password reading behind a service with live and scripted layers.
- `vault.cli` owns option parsing once for every command and maps errors to stable exit codes.

## Testing

Each package has sibling `*_tests.blood` files. Store tests use memory SQLite and migration files. Backup and restore tests use the in memory filesystem. Fixture tests copy `testdata/vault-v1/vault-go.db` and `testdata/vault-v1/legacy-sync.db` to temporary files, verify unlocks, reads, updates, versions, FTS search, and untouched legacy sync rows.

## Keychain and Touch ID

`packages/auth/src/keychain.blood` and `packages/auth/src/session.blood` provide a Keychain session cache on macOS through the signed `vault-keychain-helper` binary built from `tools/keychain-helper/vault-keychain-helper.m`. The helper uses `Security.framework` and reads secrets only from stdin. Vault verifies the helper with `/usr/bin/codesign --verify --strict` before use.

`vault register` stores the vault DEK in a `vault.biometric` Keychain item and `vault unlock` reads it after a LocalAuthentication Touch ID check. `vault unlock --ttl <duration>` creates a short lived `vault.session` record with created, last used, idle, and overall expiry timestamps. The master password and derived KEK are never cached. `vault lock` deletes the session item and `vault lock --forget` also deletes the biometric item and legacy `vault.master` item. Touch ID is a convenience gate, not a hardware key boundary; see ADR-0010. Linux and builds without the signed helper fall back to the master password prompt on a terminal.
