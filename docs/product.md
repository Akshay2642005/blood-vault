# Vault Product Brief

**Status**: Final
**Date**: 2026-12-26

## What Vault is

Vault is a command line secrets manager for one person or a small team working on one machine. It stores projects, environments, and encrypted secret values in a local SQLite file and opens that file with a master password. The target product is written in Anomaly Blood as a multi package workspace.

The product is deliberately local only. It does not talk to a server, does not sync with another store, and does not use Postgres. A backup is a local SQLite copy of the vault file.

Vault remains local developer only with no network sync until an AWS-LC release and a stable Blood release both exist. The repository is MIT licensed, so anyone may fork it and build a cloud or network side for an internal network at their own risk. Such a fork is outside this project's support and security claims.

## Why this product exists

Developers keep API keys, database passwords, tokens, and signing certificates in shell history, dotfiles, notes, and source files. Those habits leak secrets and make rotation hard. Vault gives one safe place for those values on a developer machine, with encryption at rest and a command line that fits existing shell and script workflows.

The Go version of Vault already defines the useful product: encrypted projects, environments, secret history, masked reads, import and export, process execution with injected secrets, and backup and restore. The Blood version keeps that local value and removes the two things this release does not need: the Postgres target and the sync engine.

## Scope for this release

### In scope

- One local SQLite database as the primary store.
- One optional local SQLite backup file.
- Master password setup and unlock with the existing encryption format.
- Project, environment, and secret create, read, update, delete, and history commands.
- Environment name aliases: `dev`, `prod`, and `stage`.
- Secret metadata: type, tags, expiry, rotation time, owner, checksum, and version.
- Secret search and metadata listing.
- Plaintext import and export in env, JSON, and YAML formats, with masking options on export.
- Random secret generation for rotation.
- Local SQLite backup and restore.
- Process execution with secrets injected as environment variables through `vault run`.
- Shell completion scripts.
- Clear terminal output with color control and machine readable JSON output for automation.
- A clean Blood workspace with separate packages for domain, crypto, config, auth, storage, SQLite storage, CLI, terminal UI, and the entry binary.

### Out of scope for now

- Postgres as a storage target.
- Sync in both directions, conflict handling, sync plans, sync history, and delete propagation.
- Sync related tables and types: `secret_tombstones`, `sync_runs`, `Tombstone`, and `SyncRun`.
- Storage role validation for a sync target.
- Network access from Vault code. No package may request the `.Net` capability.
- Remote collaboration, hosted storage, or team sharing across machines.
- Cloud key services and hardware tokens.
- Docs for removed Postgres and sync features.

Existing database files may still contain the sync tables and sync columns. Vault must ignore those extra objects safely and keep reading the local data.

## Product principles

1. **Local first.** The vault file is the product. No server, account, or network call is required.
2. **Safe defaults.** Secret values stay masked unless the user asks to see them. Passwords are read without echo. Errors and logs never print secret values.
3. **Compatible with existing vaults.** Existing schema version 1 databases and encrypted values from the Go version must open and decrypt in the Blood version.
4. **One clear command line.** Commands, aliases, flags, and exit codes follow one pattern across every area of the tool.
5. **Plain output for people, stable output for scripts.** Terminal output is readable and sanitized. JSON and file formats keep stable field names.
6. **Small, deep modules.** Each package hides one area of work behind a small interface. The CLI does not contain SQL, crypto, or configuration logic.
7. **No hidden state.** Backups are explicit local files. Imports and exports say when they write plaintext.

## Users and jobs

### Individual developer

- Keep project secrets out of source files and notes.
- Read a secret quickly in the terminal, or inject all secrets into a local process.
- Rotate a token and keep the old version for recovery.
- Move a project between machines with an exported file or a vault backup.

### Small local team

- Share a vault file through an approved local or removable medium.
- Keep development, staging, and production values apart.
- Review metadata such as expiry and rotation dates without revealing values.
- Back up the encrypted vault file before risky changes.

## Core workflows

### First run and unlock

The user runs `vault init`, sets a master password that meets the password rules, and creates the encrypted SQLite vault. Later commands open the configured primary SQLite file and ask for the master password. The password is checked against the stored auth hash without storing the password itself.

### Manage projects and environments

Each project owns environments. New projects get `development`, `staging`, and `production` environments, with production marked protected. The user can list projects, list environments in a project, list secrets in an environment, create projects, and delete projects. Environment aliases resolve to canonical names in every command, including delete and version history.

### Manage secrets

The user runs `vault set`, `vault get`, `vault delete`, `vault rotate`, and `vault version`.

- `set` creates or updates a secret, encrypts its value, and bumps the version on update.
- `get` masks the value by default. `--show` reveals it and `--json` returns a machine readable object with correct escaping.
- `delete` removes the secret and its version history. With sync removed, delete does not need to write a sync tombstone.
- `rotate` generates a random token or accepts a new value, replaces the value, and records a version.
- `version` shows the secret history for a key.

### Find and inspect secrets

The user runs `vault list`, `vault search`, `vault show`, and `vault diff`.

- `list` shows projects, environments, or secret metadata for one environment.
- `search` finds secrets by key and tags through SQLite full text search. Results include metadata, not decrypted values.
- `show` gives a dashboard of counts, secrets that expire soon, secrets due for rotation, and recently changed secrets.
- `diff` compares secret metadata checksums between two environments in the same project.

### Import and export

The user runs `vault import <project>/<env> <file>` and `vault export <project>/<env> --output <file>`. Files use env, JSON, or YAML format. Export is plaintext and must warn clearly. Import supports overwrite and skip errors. Secret values are encrypted before they reach SQLite.

### Run a process with secrets

The user runs `vault run <project>/<env> -- <command>`. Vault loads and decrypts secrets for that environment, adds them to the child environment, starts the process, forwards output, and returns the child exit status. The command after `--` is passed through without flag parsing by Vault. A dry run shows the command and variable names without values.

### Backup and restore

The user runs `vault backup` and `vault restore <file> --force`.

Backup writes a consistent local SQLite snapshot of the encrypted primary database, including changes that are still in the write ahead log. The backup contains encrypted values, not plaintext secrets. Restore verifies the backup, saves the current primary file as a pre restore copy, replaces the primary file, opens it again, and checks that it unlocks.

## CLI and terminal UI direction

The RepoLint Blood project is the reference for command line structure and terminal rendering.

### CLI structure

- Manual command dispatch in the entry package, with small command handlers, rather than a large declarative command framework. RepoLint does this in `src/main.blood` and it handles nested commands, aliases, and options cleanly.
- One usage text per command group and one top level help screen.
- Errors print as `vault: <message>` to standard error. Exit code `0` means success, `1` means a runtime or lookup failure that is not a usage error, and `2` means a usage error such as a missing argument or unknown flag.
- Options accept both `--flag value` and `--flag=value`. Unknown options fail before the command runs.
- Command aliases stay: `ls` for `list`, `pr` for `project`, `rm` for `project delete`, and `find` for `search`.
- `version` remains a secret history command. The binary version is available as `vault --version`.

### Terminal UI

- A pure `vault_ui` package renders strings from view data. It has no storage, crypto, configuration, or process dependencies, like RepoLint's `ui.blood`.
- The default palette follows RepoLint's truecolor 24 bit SGR values: error, warning, note, ok, bold, dim, rail, link, and label.
- Color is enabled for terminals unless `--no-color` is passed or `NO_COLOR` is set. When color is off, output contains no escape bytes.
- Every user supplied field is sanitized before printing: escape bytes are made visible, and line breaks and tabs collapse to spaces in single line fields.
- Secret values are masked by default in every human readable view. Displayed values use a short prefix or fixed mask, never a partial secret unless the user explicitly passes `--show`.
- Machine formats (`--json`, `--format json|yaml|env`) never contain ANSI color codes and keep stable field names.
- Error text is short and actionable: what failed, which item, and the next command or flag to try.

### Password entry

Password prompts come from the auth package and never echo input. The prompt uses the terminal capability, and tests replace it with a fake terminal. If no terminal is available and no supported input path exists, the command fails with a clear message instead of reading a password from standard input by accident.

## Compatibility goals

The Blood product must keep reading what the Go product writes.

- **SQLite schema version 1**: `vault_metadata`, `projects`, `environments`, `secrets`, and `secret_versions`. Sync only tables may exist in old files and are ignored.
- **Key derivation**: Argon2id with time 3, memory 65536 KiB, threads 4, key length 32, and a 32 byte random salt.
- **Auth hash**: base64 of SHA-256 of the derived key, compared in constant time.
- **Secret encryption**: AES-256-GCM with a 12 byte nonce. Stored value is base64 of nonce followed by ciphertext.
- **Checksum**: base64 of SHA-256 of the plaintext value.
- **Export dump format**: the internal vault dump used only by the old cross backend tests is not part of the local product. The Blood version does not keep those internal export and import helpers.
- **CLI import and export files**: env, JSON, and YAML file shapes stay compatible with the Go version.

Golden fixtures made with the current Go code must be captured before any Go code is deleted. The Blood tests read those fixtures, and where useful the Go tests read Blood written fixtures, so compatibility is proved, not assumed.

## What success looks like

- The Blood workspace builds and tests with the pinned Blood toolchain.
- A database created by the Go version opens, unlocks, lists, reads, updates, and backs up in the Blood version.
- A database created by the Blood version opens and unlocks in the Go version during the compatibility window.
- Every retained command works with the same arguments and aliases as the Go version, with the fixed bugs noted in the storage and CLI specs.
- `vault sync`, Postgres configuration, Postgres code, sync code, and sync tests are absent from the Blood workspace and its docs.
- No package declares the `.Net` capability.
- Terminal output has no color escape bytes when color is off, and no secret value appears in masked output or error text.
- Backup and restore are tested for consistency with active write ahead log data and for rollback when restore fails.

## Risks and constraints

- **Blood is pre-alpha.** Blood warns that the language has no backward compatibility before 1.0, has known gaps in its ownership checker, and ships unaudited crypto and TLS code. This is acceptable for a local developer tool during the conversion, but the product must not claim production security guarantees yet.
- **Crypto compatibility is exacting.** Argon2id parameters, nonce layout, base64, and byte order must match the Go code. Golden fixtures and cross implementation tests are required.
- **SQLite compatibility is exacting.** Existing files use WAL mode, foreign keys, and FTS5. The Blood SQLite layer must open them with the same pragmas and preserve the FTS triggers.
- **Password input and process control are new seams.** The Go version uses `golang.org/x/term`, `os/exec`, and signals. The Blood version needs the terminal and process services from `std.sys`, with tests that replace those services.
- **Backup safety is currently weak.** The Go backup copies the main database file without a WAL checkpoint or SQLite backup API. The Blood version must fix this before calling backup reliable.
- **No CLI tests exist in the Go version** outside sync helpers. The Blood version needs tests for each command and output mode.
- **The Go repo has misleading docs and build files.** It mentions Postgres, Docker, sync, Lua configuration, and a code coverage state that no longer matches the product. The Blood docs must describe the local only product only.

## Related decisions

- [Spec 0001: Vault on Blood, local only workspace](specs/0001-vault-local-blood/index.md)
  - [Workspace, packages, and capabilities](specs/0001-vault-local-blood/0001-workspace-and-modules.md)
  - [Local SQLite storage, crypto, backup, and import export](specs/0001-vault-local-blood/0002-sqlite-crypto-and-backup.md)
  - [CLI and terminal UI](specs/0001-vault-local-blood/0003-cli-and-terminal-ui.md)
  - [Migration and cutover](specs/0001-vault-local-blood/0004-migration-and-cutover.md)
