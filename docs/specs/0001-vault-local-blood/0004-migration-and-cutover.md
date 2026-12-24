# 0004. Migration and cutover

**Child of:** [0001. Vault local only Blood implementation](index.md)

## Summary

The conversion happens in compatibility first slices, not in one rewrite. Before any Go source is removed, the team captures encrypted vault files, backups, export files, and expected command results from the current Go implementation. Blood packages then grow behind fixture tests until they can open, unlock, read, update, back up, restore, import, and export the same files. Only after the Blood binary passes the compatibility suite and a manual smoke run does the Go tree, Postgres backend, sync engine, role checks, their commands, tests, and documentation get removed.

The database schema and encryption format do not change. That keeps the cutover reversible while the Go tree still exists and lets an old vault file move between the two binaries without a data rewrite.

## Context

The current Go repository contains working local encrypted storage, but also carries Postgres code, a sync engine, tombstones, sync runs, storage role checks, duplicate export code, duplicate environment normalization, and CLI bugs listed in the CLI spec. Its documentation still describes Docker, Postgres, sync, and CGO builds; some claims such as Lua configuration or absent tests are stale.

The Go SQLite tests need `-tags sqlite_fts5`, the build uses CGO, and the release configuration disables CGO, which conflicts with SQLite FTS5. There are no command tests outside sync. The local only Blood product removes sync and Postgres and keeps one SQLite file with an optional local backup.

Blood toolchain 0.0.22 is pre alpha, with known ownership checker gaps and unaudited crypto libraries. The migration therefore protects user data with fixtures, cross checks, backups, and rollback instead of trusting a one way conversion.

## Requirements

**User stories**

- As an existing Vault user, I can point the new Blood binary at my Go created vault file and unlock it with the same password without losing or rewriting data.
- As a maintainer, I can prove compatibility from checked in fixtures and both direction tests before old code is deleted.
- As a maintainer, I can cut over and roll back with the same schema and crypto, and I have a tagged Go baseline and backups if cutover fails.
- As a reader of the repository, I see only the local Blood project after cutover, with accurate build, test, and command documentation.

**Acceptance criteria**

- **AC-M1** Before Go source removal, a fixture capture step creates `testdata/vault-v1/` containing a Go created vault with a known dummy master password, salt, auth hash, projects, default environments, secrets, tags, versions, rotation history, expiry and rotation timestamps, a Go backup copy, export files in env, JSON, and YAML with and without mask and metadata, and a legacy vault file that also has tombstone and sync run rows and sync columns set. The fixture directory has a manifest with the dummy password, expected metadata, checksums, and which AC each file supports. No real user secret or password is stored.
- **AC-M2** Blood crypto tests match Go fixtures byte for byte for salt, Argon2id derived key, auth hash, AES GCM nonce plus ciphertext envelope, and plaintext checksum. Blood store and sqlite tests open the Go fixture vault, unlock it with the dummy password, read every project, environment, secret metadata, version history, and decrypted value, verify FTS search results, and mutate a copy with a new secret, update, rotate, and delete.
- **AC-M3** During the compatibility window, a small Go harness in a temporary directory or test package (never shipped) opens a Blood written copy of the fixture, unlocks it, reads values and versions, and runs backup and export checks. The harness is removed after cutover gate sign off and its expected results stay in the fixture manifest.
- **AC-M4** Conversion proceeds in listed slices: workspace and manifests, domain and crypto, config and auth, store and sqlite, backup and restore, import and export, CLI and UI, entry binary. Each slice compiles, passes `blood check`, its focused `blood test`, and `blood lint`, and leaves the workspace buildable.
- **AC-M5** Postgres and sync are removed everywhere by cutover: no `internal/cli/sync`, `internal/cli/sync.go`, `internal/sync`, `internal/storage/postgres`, `internal/storage/roles`, no `sync`, `sync_run`, tombstone, `SyncStatus`, `MarkSynced`, `RecordSyncRun`, or role methods in domain or storage, no Postgres fields used by config, no `lib/pq`, no Postgres Docker compose file, no sync commands or tests, and no `.Net` capability. Legacy sync keys and old sync tables or columns in an existing vault file load and remain untouched.
- **AC-M6** Backup and restore across versions work: Blood creates a consistent backup of the Go fixture vault including WAL rows and mode 0600; Blood restores a Go produced backup with `--force`, keeps `<primary>.pre-restore`, validates, and unlocks; during the window a Go produced backup and a Blood produced backup each open and unlock in the other implementation. Missing `--force` refuses and a failed restore leaves the old primary usable.
- **AC-M7** Import and export cross checks pass for all three formats. Blood imports files exported by Go and Go imports files exported by Blood during the window. Import overwrite creates a new valid version row and never hits the old unique constraint. Export mask output matches the Go shape.
- **AC-M8** After cutover the repository contains one Blood workspace with no Go module or Go source required for build, test, or release. The old Go release can be kept only as a git tag or branch outside the working tree. Build uses pinned Blood 0.0.22 and committed `package.lock`, needs no CGO, and produces the `vault` binary.
- **AC-M9** Documentation matches the local only Blood project: README, `DOCUMENTATION.md`, or its replacement, AGENTS, build and task files, release configuration, and CI describe only Blood commands, config, backup and restore, and supported commands; stale Docker, Postgres, sync, Lua config, CGO, wrong ldflags, and false coverage claims are gone; changed behaviors from the CLI spec are called out in a short upgrade note.
- **AC-M10** Cutover is gated by a recorded checklist: fixture tests green, full workspace test, lint, check, and build green, smoke script passes every retained command and alias, `run` child exit and signal behavior works on supported platforms, backup restore rollback proven, color off and on outputs checked without escape bytes when off, no sentinel secret appears in any captured output, legacy sync keys ignored, and old sync tables preserved. Rollback instructions and the Go baseline tag exist before the Go tree is deleted.

## Options considered

**Option 1: compatibility first, slice by slice replacement with fixture capture, then remove Go (chosen).** Freeze the data contract with Go generated fixtures, build Blood in working end to end slices, and delete old code only after the gate. The old binary remains available by tag for rollback because schema and crypto stay unchanged.

**Option 2: big bang rewrite in a separate branch and replace at once.** Faster to start, but no intermediate proof, high risk of subtle crypto or SQLite mismatch, and no safe way to compare behavior without porting tests first. Rejected because Vault holds user secrets.

**Option 3: dual running implementations in the product with a runtime choice.** Keeps Go as fallback inside the shipped binary or repository, but doubles builds, dependencies, CI, and security review, and leaves Postgres and sync code alive. Rejected by the local only product decision.

## Decision

**Chosen option: Option 1.**

Keep schema version 1 and the existing crypto envelope unchanged. Capture fixtures from Go first, grow Blood packages in the order in the workspace spec, and require both direction compatibility tests until the cutover gate passes. Remove Postgres, sync, roles, Go source, and stale docs in one controlled cleanup phase after the gate. Keep the Go release as a tag for rollback.

## Rationale

The expensive failures in this migration are silent data failures: a wrong Argon2id parameter, a GCM tag layout difference, an FTS5 trigger mismatch, a lost WAL row in backup, or a version bump collision on import. Fixtures and both direction checks catch those before real vault files are touched. Removing sync and Postgres only after parity is proven avoids debugging two changes at once. Keeping schema and crypto identical means rollback is a binary swap plus backup restore, not a data migration.

## Migration plan

### Strategy

Compatibility first with a shared golden fixture set. The Go code is the oracle until cutover. Blood slices are built under `packages/*` and proven with `blood test`; a temporary Go harness proves Blood files open in Go. No public schema or encryption change happens in this migration. After the gate, delete Go and removed features, update docs and CI, and keep the fixture tests as permanent regression coverage.

### Phases

| Phase | Work | Exit gate | ACs |
|---|---|---|---|
| 0. Baseline and fixtures | Tag Go baseline, capture fixture vault, backup, legacy sync table vault, export files, manifest, and expected command outputs. Record current binary hash or tag. | Fixture directory complete and reproducible by a documented capture command; Go tests for capture pass | AC-M1 |
| 1. Workspace, domain, crypto | Create workspace manifests and caps, domain types and validators, crypto functions and golden tests | `blood check` and crypto tests match fixtures | AC-M2, AC-M4 |
| 2. Config, auth, store, sqlite | Config YAML and legacy keys, password policy and prompt, store role interfaces, SQLite open, memory, schema apply, repository, FTS5 search | Blood opens and unlocks Go fixture, reads and mutates a copy; store tests on memory SQLite pass | AC-M2, AC-M4 |
| 3. Backup, restore, import, export | Snapshot including WAL, restore validation and rollback, format fixtures, overwrite version fix | Cross checks for backup, restore, import, export pass with Go harness | AC-M6, AC-M7 |
| 4. CLI, UI, entry | Parser, handlers, renderer, completion, run process seam, entry layers and binary | Command tests and smoke output pass, `run` exit and signal cases proven | AC-M4, AC-M10 |
| 5. Compatibility gate | Full Blood suite, lint, check, build, Go harness both directions, manual smoke checklist, docs upgrade note drafted | Signed cutover checklist; Go baseline tag and rollback steps written | AC-M2, AC-M3, AC-M6, AC-M7, AC-M10 |
| 6. Cleanup | Delete Go source, sync, Postgres, roles, old commands and tests, stale docs, CI and release config; update docs | Repository builds and tests from clean checkout with Blood only; removed code search clean | AC-M5, AC-M8, AC-M9 |
| 7. Post cutover verification | Run clean checkout check, test, lint, build, smoke script, fixture suite; remove temporary Go harness | All green; final commit keeps fixtures and cutover note | AC-M3, AC-M8, AC-M10 |

### Rollback

- Before cutover: revert Blood branch changes; Go baseline is untouched. No user data migration has shipped.
- At cutover: keep the Go release tag or artifact available. Because schema version and crypto stay identical, the old Go binary can open a Blood written vault and backups during the window. If a Blood release shows a data problem, restore the last verified backup, switch users back to the Go binary, and keep the failed Blood vault copy for diagnosis.
- Restore safety: Blood restore always writes `<primary>.pre-restore` and verifies unlock and project listing before declaring success. On any failure it leaves the old primary in place. Backup writes to a temporary path, verifies the result, then renames to the final path with 0600 mode.
- After the compatibility window closes and the Go tree and harness are removed, rollback means restoring a backup file and checking out the Go tag in a separate workspace, not reverting schema. No automatic data change is applied in either direction.

### Risks

| Risk | Impact | Mitigation | Owner signal |
|---|---|---|---|
| Argon2id, AES GCM, or checksum bytes differ subtly from Go | Existing vaults fail unlock or decrypt wrong | Fixtures with exact bytes, cross decrypt tests both directions, no schema or crypto change in this migration | Crypto fixture tests fail |
| bsqlite schema or FTS5 behavior differs for triggers, external content, or rank order | Search missing or stale rows, old schema fails to open | Open the real Go schema fixture, test triggers on insert update delete, compare search result order and rows, spike FTS5 early | Store and sqlite fixture tests fail |
| WAL backup misses committed rows or corrupts primary | User backup cannot restore recent secrets | Checkpoint or snapshot through SQLite service, backup of open fixture with WAL rows, restore and unlock verification in both implementations | Backup and restore cross tests fail |
| Blood process spawn or signal API lacks inherited stdio child supervision | `vault run` cannot forward signals or return exact child code | Spike `std.sys` process and signal layers before CLI run step, keep `run_child` seam, use no FFI or `Unsafe`; if blocked, report and decide before releasing `run` | CLI process seam tests or manual smoke fail |
| Blood toolchain or official package changes break the workspace | Build or crypto behavior drifts | Pin 0.0.22 in `workspace.blood`, commit `package.lock` with hashes, upgrade only in a dedicated change with fixture suite | CI uses fixed toolchain version |
| Ownership checker gaps or pre alpha compiler bugs | Memory safety or build instability in secret handling | Keep functions small, zeroize where supported, avoid `Unsafe` and FFI, rely on tests and review, record compiler issues as follow ups | `blood check`, lint, tests or review findings |
| Old sync tables and columns touched or dropped | Old DB loses structure or future reader breaks | Schema fixture includes sync rows and columns; Blood never reads or writes them; tests assert table definitions and rows unchanged after CRUD | Schema compatibility test fails |
| Docs and scripts keep old Postgres, sync, Docker, or CGO steps | Users run wrong commands or build fails | Documentation cleanup phase tracked by AC-M9, grep checks in cutover review, upgrade note for changed CLI behavior | Cutover checklist fails |
| Fixture contains real secrets | Leak in repository | Use dummy password and sentinel values only, review fixture manifest, never capture from a developer home vault | Review and fixture test |
| Dual implementation drift during window | Go and Blood diverge and cross tests mask a bug | Both direction harness runs before each compatibility change, fixtures checked in, window kept short, harness removed at end | Gate checklist |

## Build plan

1. Write and run the Go fixture capture command with dummy data, outputs, and manifest under `testdata/vault-v1/`. Confirm the Go baseline tests and capture reproduce the same fixture on a clean checkout. Tag the Go baseline and write rollback steps.
   Satisfies **AC-M1**, **AC-M10**.
2. Build workspace, domain, and crypto slices and make crypto fixture tests pass. Run the first compatibility read test of the Go vault metadata and salt.
   Satisfies **AC-M2**, **AC-M4**.
3. Build config, auth, store, and sqlite slices. Open and unlock the Go fixture, read and mutate a copy, search metadata, and verify old sync tables stay untouched. Add the temporary Go harness that opens a Blood written copy.
   Satisfies **AC-M2**, **AC-M3**, **AC-M4**, **AC-M5**.
4. Build backup, restore, import, and export slices with WAL fixture checks, 0600 mode, rollback, format fixture tests, overwrite version fix, and both direction cross checks.
   Satisfies **AC-M6**, **AC-M7**, **AC-M4**.
5. Build CLI, UI, and entry slices with parser and handler tests, completion, color and sanitizer checks, process seam, and manual smoke script.
   Satisfies **AC-M4**, **AC-M10**.
6. Run the compatibility gate checklist, capture evidence, and mark the cutover go decision. Then delete Go source, sync, Postgres, roles, removed commands and tests, stale build and CI files, and update docs with the upgrade note.
   Satisfies **AC-M5**, **AC-M8**, **AC-M9**, **AC-M10**.
7. Verify from a clean checkout with pinned Blood 0.0.22: check, test, lint, build, binary smoke, fixture suite, backup restore, legacy sync table preservation, and no ANSI when color is off. Remove the temporary Go harness and record the completion note.
   Satisfies **AC-M3**, **AC-M8**, **AC-M10**.

## Consequences

**Positive**

- Existing encrypted vault files and backups keep working across the cutover.
- Schema and crypto stability make rollback a binary and backup step, not a data conversion.
- Removed Postgres, sync, roles, and CGO reduce code, dependency, and documentation surface.
- Fixture tests stay as permanent regression protection after Go is gone.

**Negative or tradeoffs**

- Phase 0 and the dual direction harness cost time before the first visible Blood feature.
- The compatibility window carries two toolchains and temporary Go test code until gate sign off.
- Blood pre alpha libraries and compiler require pinned versions, a spike for process and signal work, and follow ups for compiler gaps.
- Some old Go behaviors change on purpose, so users and scripts need the short upgrade note.

**Neutral**

- Fixture files use dummy secrets and stay in the repository for regression tests.
- The Go release remains available as a tag or artifact for rollback, but is not built or tested by the new workspace.
- No online migration or server component is part of this cutover.
