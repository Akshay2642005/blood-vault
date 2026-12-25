# 0001. Vault local only Blood implementation

**Date:** 2026-12-26
**Status:** Accepted

## Structure

- [0001. Blood workspace and modules](0001-workspace-and-modules.md): workspace manifest, nine member packages, capability graph, module interfaces, entry layer composition, test layers, and build commands.
- [0002. Local SQLite storage, crypto, backup, and import export](0002-sqlite-crypto-and-backup.md): schema version 1 compatibility, Go crypto byte compatibility, store role interfaces, consistent backup, safe restore, and import export formats.
- [0003. CLI and terminal UI](0003-cli-and-terminal-ui.md): retained command surface, shared strict parser, exit codes, masking, sanitizing, RepoLint truecolor renderer, password prompt service, completion, and child process behavior for `run`.
- [0004. Migration and cutover](0004-migration-and-cutover.md): fixture capture from Go, compatibility both directions, slice order, removal of Postgres, sync, and roles, documentation cleanup, rollback, and risks.

## Summary

Vault becomes one local only Blood workspace with a single binary. It keeps the encrypted SQLite schema version 1 file, the existing crypto envelope, the familiar commands and aliases, and explicit local backups. It drops Postgres, sync, tombstones, sync runs, storage roles, the `.Net` capability, Cobra, Viper, CGO, and the old duplicate storage and formatting code.

The workspace uses pinned Blood toolchain 0.0.22 and nine packages under `packages/*`. Compatibility with existing Go written vault files is proven from checked in fixtures before any old code is removed. The CLI becomes predictable and safe: strict parsing, clear exit codes, masked values by default, sanitized terminal output with a pure renderer, and a `run` command that returns the child process status.

## Requirements

- **R1 Local only:** there is no network capability, Postgres backend, sync command, sync type, tombstone write, role check, or remote service. Legacy sync and Postgres config keys and old database sync tables or columns are ignored and left untouched.
- **R2 Compatibility:** an existing Go written schema version 1 vault opens, unlocks with the same password, reads, searches, updates, rotates, deletes, backs up, restores, imports, and exports from the Blood binary. Encrypted fields stay byte compatible with Go.
- **R3 One workspace:** one root `workspace.blood`, pinned toolchain 0.0.22, committed `package.lock`, nine members with explicit capabilities, no FFI or `Unsafe`, and one composition root in the entry package.
- **R4 One CLI:** retained commands and aliases keep their meaning, invalid input fails before action with exit 2, runtime failures exit 1, success exits 0, and `vault run` returns the child status. Help, completion, and errors are plain, stable, and sanitized.
- **R5 Safe defaults:** secret values are masked in all views except `get --show`, passwords never echo, no value reaches an error or verbose line, export is explicitly plaintext with a warning, and backup and export files use mode 0600 where supported.
- **R6 Safe cutover:** Go fixtures exist before removal, both direction tests pass, the Go baseline remains available for rollback, and documentation, CI, and build files describe only the local Blood project after cutover.

## Decision

Build Vault as a Blood workspace at the repository root with nine member packages: domain, crypto, config, auth, store, sqlite, ui, cli, and the `vault` entry package. Use official Blood packages `sql`, `sql.sqlite`, and `yaml` from toolchain 0.0.22 and pure Blood `std.crypto` for Argon2id, AES GCM, and SHA-256. Keep schema version 1 and the Go crypto format unchanged. Replace the 50 method storage interface with role interfaces inside `vault.store`, put connection and backup work in `vault.sqlite`, put password policy and the no echo prompt in `vault.auth`, and render all human output through pure `vault.ui`. Use manual command dispatch with a shared strict parser. Delete Go, sync, Postgres, and roles only after fixture and cross implementation tests pass.

## Architecture

### Package flow

```text
vault (entry, pre scan, live provide layers)
  -> vault.cli (parser, command handlers, run process seam)
       -> vault.config  -> yaml
       -> vault.auth    -> std.sys.Tty prompt service
       -> vault.store   -> sql, vault.domain, vault.crypto
       -> vault.sqlite  -> sql.sqlite, vault.store, schema, backup, restore
       -> vault.ui      -> pure strings
  -> vault.domain, vault.crypto, vault.config, vault.store, vault.sqlite for composition
```

The entry package is the only place that composes live services. Commands declare needs and receive layers through Blood's `provide` mechanism. Domain and UI have no service needs; crypto has only randomness; config has filesystem and environment; auth has standard streams and terminal; store has clock, randomness, and SQL; sqlite adds files and standard streams; cli adds process and scheduler work.

### Deepened seams against the Go tree

These seams come from the deepen architecture review and the map codebase findings:

- **One store seam with role interfaces:** the Go `storage.Backend` combined lifecycle, projects, environments, secrets, search, backup, export, import, sync, tombstones, and role checks in about 50 methods. The new design removes sync and roles entirely, keeps storage operations behind role interfaces in `vault.store`, and gives connection, checkpoint, backup, and restore one home in `vault.sqlite`. Callers and memory tests cross a smaller interface; SQL, encryption wiring, and transaction detail stay inside.
- **One environment normalizer:** the duplicate Go functions in the CLI aliases file and sync options package become one pure function in `vault.domain`. Delete and version now use it too.
- **One export and import path:** the duplicate SQLite and Postgres export code disappears because Postgres is removed and one mapping in `vault.store` handles env, JSON, and YAML shapes.
- **One password seam:** password policy, prompt text, no echo reading, retry, and scripted tests live in `vault.auth` behind a `PasswordPrompt` service, instead of being repeated in every command or tied to a raw terminal device.
- **One renderer:** four formatter wrappers and per command printing become pure view functions in `vault.ui` with one palette, one sanitizer, one mask policy, and one width rule.
- **One command parser and startup path:** shared strict option specs replace Cobra parsing and manual per command loops; entry pre scan handles help, version, and completion without opening a vault; one layer stack builds runtime services.

### Capability and trust boundary

No package grants `.Net`. Workspace grants cover only official Blood packages (`sql.sqlite` to `bsqlite`, and any package provider Blood requires after a compiler check). Crypto, config, store, and sqlite functions do not access the process layer; CLI handlers do not access `sql.sqlite` or raw `bsqlite`; the renderer does no I/O. Official crypto and SQLite packages are pre alpha and unaudited, so the migration fixtures and cross tests are part of the trust boundary, not optional checks.

## Cross child contracts

- **Compatibility contract (0002 and 0004):** schema version 1 tables, columns, indexes, foreign keys, and FTS5 triggers stay identical to Go. New databases create the same schema, including legacy sync tables and columns, although Blood never reads or writes tombstones, sync runs, sync status, or last synced timestamps. Salt, Argon2id parameters, auth hash, AES GCM envelope, and checksum rules are exactly those in 0002. Fixtures under `testdata/vault-v1/` are the source of truth for both specs.
- **Workspace contract (0001):** package names, directories, caps, test caps, dependencies, and interfaces are those in 0001. Only `packages/vault` composes live layers. No member uses `.Net`, FFI, `std.Unsafe`, or a live clock in tests. A compiler check may adjust grant syntax, never widen caps beyond the listed needs.
- **Storage boundary contract (0001 and 0002):** `vault.store` owns schema constants, role interfaces, repository behavior, transactions, FTS search, version rules, and transfer mapping. `vault.sqlite` owns opening files or memory databases, applying and checking schema, WAL checkpoint, backup snapshot, restore validation, pre restore copy, atomic replacement, and rollback. The storage operations table in 0002 is implemented across these two packages with the split stated here.
- **CLI and UI contract (0003):** handlers pass view structs to pure `vault.ui` functions and print the result once. `vault.ui` owns palette, sanitizing, masking, display width, sorting presentation, and layout. Exit code meanings, `vault: ` error prefix, global options, and `run` child status passthrough come only from 0003.
- **Config contract (0002 and 0003):** default path is `$HOME/.config/vault/config.yaml`; `--config` selects an explicit file. Primary path defaults to `~/.local/share/vault/vault.db` and backup path to `~/.local/share/vault/vault.backup.db`; legacy `storage.type` and `storage.path` override primary path and type; only sqlite type is supported; legacy sync and Postgres keys are ignored; crypto config keys never change fixed Go crypto parameters.
- **Error and secret contract (0001 and 0003):** package errors are typed; main maps usage to 2, runtime and lookup to 1, success to 0, and child status through `run`. Messages never include passwords, keys, or decrypted buffers. Secret buffers and passwords are zeroized where Blood ownership allows.
- **Test contract (all children):** sibling `*_tests.blood` files, deterministic `provide` layers, fixture tests for every compatibility AC, sanitizer and sentinel secret tests for every view and error path, and no live network or developer home dependency.

## Build plan

Slices follow a tracer bullet approach: each slice runs end to end from the entry binary or a package fixture seam and leaves the workspace green. This ordering mirrors the migration plan in 0004.

1. **Fixture and workspace foundation:** tag Go baseline, capture `testdata/vault-v1/` fixture vault, legacy sync table vault, backup, exports, and manifest, create workspace and manifests, domain and crypto packages, and pass crypto and fixture metadata tests. Covers AC-W1 to AC-W4, AC-D2 to AC-D4, AC-M1, and AC-M2.
2. **Open, unlock, and read old vaults:** config with legacy keys, auth password service, store schema constants and role interfaces, sqlite open, memory, schema apply, health and unlock path, project and environment reads; prove reading the Go fixture and mutating a copy without touching sync tables. Covers AC-W4 to AC-W9, AC-D1, AC-D4, AC-D5, AC-D9, and AC-M2.
3. **Secret lifecycle and metadata search:** set, get, list, delete, rotate, versions, transactions, version bump, cascade delete, FTS5 triggers and metadata only search. Covers AC-D5 to AC-D8 and the store half of AC-C6 to AC-C12.
4. **Backup and restore:** consistent snapshot with WAL rows, 0600, configured default path, restore validation, pre restore copy, verification, and failure rollback; cross check with Go backup during the window. Covers AC-D10, AC-D11, AC-M6, and the backup and restore handlers.
5. **Import and export:** env, JSON, YAML shapes locked by fixtures, mask, metadata, atomic 0600 write, plaintext warning, overwrite version fix, skip errors transaction rule, and Go cross checks. Covers AC-D12, AC-M7, and the data transfer handlers.
6. **Full CLI, UI, and entry binary:** parser and help, color and sanitizing renderer, every retained command and alias, password prompt Live and Scripted layers, completion for four shells, entry pre scan and layer stack, `run` dry run redaction and process seam. Covers AC-W5 to AC-W10, AC-C1 to AC-C22, and AC-D13 for ignored sync keys.
7. **Compatibility gate:** temporary Go harness opens Blood output, full fixture suite, command and smoke tests, process exit and signal checks, docs upgrade note draft, and recorded rollback steps. Covers AC-M2, AC-M3, AC-M6, AC-M7, and AC-M10.
8. **Cleanup and final verification:** remove Go tree, sync, Postgres, roles, old commands, tests, and dependencies; update README, documentation, AGENTS, build, release, and CI; verify clean checkout check, test, lint, build, smoke, fixture, and secret hygiene gates; remove temporary Go harness. Covers AC-W8, AC-W11, AC-M5, AC-M8, AC-M9, and AC-M10.

## Consequences

**Positive**

- Existing vault files and backups keep working with no schema or crypto rewrite.
- One windowed workspace with declared capabilities, a pure renderer, one parser, and a single store seam lowers coupling and makes secret handling rules testable.
- Postgres, sync, roles, CGO, Cobra, and Viper are removed, leaving one local binary and a small dependency set.
- Fixture and both direction compatibility tests stay as permanent regression coverage.

**Negative or tradeoffs**

- Blood toolchain and official packages are pre alpha, need pinning, and may require workarounds or focused spikes for FTS5 order, process spawn, and signals.
- Two implementations coexist during the compatibility window, adding temporary test harness and discipline.
- Some CLI behaviors change on purpose and need a short upgrade note.
- Nine workspace manifests add ceremony for very small changes.

**Neutral**

- Schema version 1 keeps unused legacy sync tables and columns in new files.
- Plain ANSI text replaces any TUI or formatter library.
- No server, cloud, remote collaboration, or Postgres path is planned in this decision.

## Follow-up

- Ask for an independent cross check of these specs before building, focused on values an implementation would have to invent, capability grant syntax, and the storage and sqlite boundary.
- Spike the Blood 0.0.22 `std.sys` process spawn, inherited stdio, wait, and signal forwarding APIs before finalizing `vault run`; record the result and adjust only the process seam if needed.
- Spike `sql.sqlite` against the exact Go schema, FTS5 external content triggers, rank ordering, WAL checkpoint, and existing database file open before removing Go.
- Confirm the exact `Workspace` grant placement and `package.lock` format with `blood check` and `blood pkg lock`; record adjustments in the build notes.
- Add a short upgrade note for intentional CLI behavior changes when cutover happens.
- Revisit schema version and crypto parameters in a separate future decision; this migration keeps them fixed.

## Rationale

See [rationale.md](rationale.md) for context, options considered, the reasoning behind the chosen workspace, parser, storage, renderer, and migration approaches, and the research notes from Blood and RepoLint.
