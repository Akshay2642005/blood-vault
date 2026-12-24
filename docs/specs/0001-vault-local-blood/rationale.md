# Rationale

## Context

Vault is a local secret manager written in Go. The current system works, but its architecture and scope have grown past the product. It carries a Postgres sync target, a snapshot reconciliation engine, tombstones, sync runs, storage role validation, duplicate export code, duplicate environment normalization, a 50 method storage interface, Cobra and Viper dependencies, CGO SQLite builds, and documentation that still describes old features. The local workflow is much smaller: one encrypted SQLite file, an optional local backup, one terminal user, and a small set of commands.

The user asked to turn Vault into a Blood project with a Blood workspace. The product scope for now is local only: no Postgres, no sync, SQLite storage only, local saving only. The CLI and UI reference is the RepoLint project at `~/Desktop/repolint`, which is also written in Blood and shows a practical command row, option parsing pattern, exit code convention, and pure ANSI renderer.

Blood is early pre alpha. It has no compatibility promise before 1.0, known ownership checker gaps, and unaudited crypto libraries. That does not block a rewrite, but it changes how the rewrite must be done: pin the toolchain, commit the lock file, keep sensitive operations simple, prove compatibility with fixtures, and keep a rollback path until the new binary is verified.

## Options considered

### Option 1: Blood workspace with official Blood packages and local only scope (chosen)

- Workspace at the repository root with `workspace.blood`, members `packages/*`, toolchain 0.0.22, committed `package.lock`.
- Nine members: domain, crypto, config, auth, store, sqlite, ui, cli, and the `vault` entry package.
- Official packages: `sql` with `sql.sqlite` (which uses pure Blood `bsqlite`) for storage, and `yaml` for configuration.
- Crypto from `std.crypto`: Argon2id, AES GCM, SHA-256, constant time compare, and `std.sys.Random` for randomness.
- Manual command dispatch with one shared strict parser and static completion text.
- Pure `vault.ui` renderer with the RepoLint truecolor palette and no TUI library.
- Keep schema version 1 and the Go crypto envelope byte compatible. Remove Postgres, sync, roles, and tombstones.
- Convert in slices with Go fixtures and a temporary both direction compatibility check, then remove Go.

### Option 2: Blood monolith with fewer packages and more built in behavior

- One Blood package with several source files, unrestricted capability set, and fewer manifests.
- `std.cli` derive for command parsing, raw `bsqlite` calls, `pkg/config` with TOML, and `pkg/tui` for terminal screens.
- Faster first compile and less manifest ceremony.

Rejected because one capability set cannot prove that crypto, config, UI, and process code stay separate; raw `bsqlite` exposes statement and schema detail to every caller; moving config from YAML to TOML breaks existing config files or adds a migration; `std.cli` lacks PowerShell completion and is awkward around `vault run` and its child `--` arguments; and `pkg/tui` needs FFI for a line based tool. The monolith also repeats the loose boundaries that made the Go storage layer hard to change.

### Option 3: Keep Go engine and write only a Blood CLI wrapper

- Leave storage, crypto, and config in Go behind a local process or FFI boundary.
- Rewrite only the CLI and renderer in Blood.

Rejected because it keeps CGO or adds a process or FFI boundary around secrets, does not remove the Go code or the mega storage interface, and contradicts the goal of a genuine Blood workspace. It also keeps the old dependency and release complexity.

### Sub decision: CLI parsing, manual dispatch versus `std.cli`

Manual dispatch with declarative option specs was chosen. RepoLint proves the shape works: small handlers, `fail_msg` that exits 2, option parsing that accepts `--flag value` and `--flag=value`, and no framework startup. The team needs strict missing value errors, global options before or after the command, per command help, `--` literals for `set` and `rotate`, and special `--` handling for `run` where everything after the separator belongs to the child. `std.cli` offers useful derives and completion for three shells, but not PowerShell, and constrains these cases. Manual dispatch with shared specs keeps help, parsing, and completion generated from one table. The cost is owning a small parser and four static completion scripts.

### Sub decision: SQLite access, `sql.sqlite` versus raw `bsqlite`

`sql` with `sql.sqlite` was chosen. It gives typed rows, transactions, named queries, migrations, consistent error variants, and a memory layer for tests. `bsqlite` sits underneath and is available when a low level operation is needed inside `vault.sqlite`, such as checkpoint or pragma calls. Direct `bsqlite` everywhere would expose SQL and statement lifetime to store and CLI code and make the FTS5 and trigger work harder to test. The risk is that `sql.sqlite` must support the exact Go schema, FTS5 external content triggers, WAL behavior, and old database files; that risk is covered by an early fixture spike.

### Sub decision: configuration, YAML with `pkg/yaml` versus TOML with `pkg/config`

YAML with `pkg/yaml` was chosen. Existing users have `$HOME/.config/vault/config.yaml` with nested storage sections, legacy flat keys, and ignored sync keys. `pkg/yaml` is a pure Blood YAML 1.2.2 parser and emitter with no FFI. `pkg/config` supports TOML and env files only, so using it would require a new format or a conversion step. The config module owns defaults, persistent path rules, and legacy precedence, and tests use `MemFs`. YAML edge cases and anchors are not needed for this small config, so the parser surface stays narrow.

### Sub decision: UI, pure renderer versus TUI library

Pure `vault.ui` was chosen. Vault output is short lines, tables, warnings, and help text. A pure function from view data, color mode, and width to a string is easy to test, deterministic, and shares the RepoLint truecolor palette and sanitizing rules. `pkg/terminal` and `pkg/tui` need FFI and Clang, add state for a screen model, and are unnecessary for command output. The only interactive terminal need is a no echo password prompt, which lives behind `vault.auth` using `std.sys.Tty.prompt_no_echo`. Sanitizing and display width use pure `std.text` helpers.

### Sub decision: storage compatibility, keep schema version 1 versus design a new native schema

Keep schema version 1 was chosen. The schema has all local data the product needs, and keeping it means existing vault files and backups open without conversion, rollback is a binary swap, and fixture work can compare exact bytes. New files still create the legacy sync tables and columns so old tools and schema checks see the same shape, but Blood never reads or writes sync data. Designing a new native schema would be cleaner in isolation but forces a data migration, dual write or conversion step, and new rollback risk before the rewrite has proven itself. Any schema change belongs in a separate future decision with its own migration.

### Sub decision: migration, compatibility first versus big bang or dual product

Compatibility first with fixtures and slice conversion was chosen. It front loads the capture work, but every later slice has a concrete oracle. A big bang rewrite cannot tell a crypto byte mismatch from a UI bug until the end. Dual running implementations in the product would keep Go, Postgres, sync, and their dependency and review cost alive. The temporary Go harness outside the shipped workspace gives the needed cross check without making Go part of the product.

## Rationale

The chosen design targets the real friction points in the Go tree:

- Storage is split along roles with one deep store seam and one sqlite seam for files, backup, and restore. Callers learn less, tests replace memory or files cleanly, and SQL stays local.
- Environment normalization, export mapping, password prompting, rendering, and command parsing each have one home. These were the duplicate or scattered areas in the Go code.
- Capabilities turn security rules into manifest facts. A missing `.Net` grant, a pure UI package, and a CLI that never touches `bsqlite` are visible and checkable.
- Compatibility is a product requirement, not an implementation detail. Schema and crypto stay fixed so users keep their data and the team keeps rollback.
- Local only scope removes code that has no user in this product. Postgres, sync, tombstones, and roles were the largest source of duplicate backends, config keys, tests, and misleading docs.
- The CLI fixes focus on real risks found in source: JSON injection and value leaks in `get --json`, dry run value leaks in `run`, swallowed search errors, environment alias bugs on delete and version, import overwrite version collision, non deterministic grouping, and backup copies that ignore WAL.

The main tradeoffs accepted are pinned pre alpha dependencies, a custom parser, temporary dual compatibility work, and nine manifests for a small repository. Each is bounded by tests, checks, or a short window, and each avoids a larger risk: data loss, hidden capabilities, or keeping the old architecture.

## Research notes and evidence

These notes come from reading the Vault Go source, the RepoLint reference at `~/Desktop/repolint`, and the Blood toolchain and package signatures installed at `~/.blood` for version 0.0.22. They are planning evidence, not a substitute for the build spikes listed as follow ups.

- **Vault Go source:** entry is `cmd/vault/main.go` into `internal/cli`; Cobra and Viper drive commands and YAML config; `internal/storage/storage.go` declares the large backend interface; SQLite and Postgres backends both implement export; `internal/cli/sync` and `internal/sync/engine` own sync; `internal/cli/aliases.go` and `internal/cli/sync/options.go` both normalize environments; crypto uses Argon2id with time 3, memory 65536 KiB, threads 4, key length 32, salt 32, AES GCM with 12 byte nonce, base64 nonce plus ciphertext, and base64 SHA-256 plaintext checksum. Schema version 1 has five product tables plus legacy tombstone and sync run tables and columns, with FTS5 external content triggers.
- **Vault behavior reads:** `get --json` builds JSON with raw string formatting and prints the raw value regardless of `--show`; `search` prints an error as empty success and groups with maps; `delete` and `version` skip alias normalization; `run` strips every `--dry-run` token, prints values in dry run, and returns a generic exit error; `backup` copies the database file directly; `restore` overwrites without validation or rollback; `import --overwrite` can reuse the current version number. These findings seed the acceptance criteria in 0002 and 0003.
- **RepoLint reference:** single Blood package `repolint` with entry `repolint.main`, toolchain 0.0.22 pinned in `package.lock`, manual dispatch and strict option helpers, `fail_msg` with exit 2, pure `ui.blood` renderer with the truecolor palette and sanitizer, and tests that strip SGR and assert plain equality, determinism, and sanitization. Trap noted: RepoLint color auto checks only `NO_COLOR` and not terminal state, and its padding uses byte length, so Vault improves both in 0003.
- **Blood workspace and packages:** `workspace.blood` supports member globs, optional grants, and toolchain pin; `package.blood` supports deps, caps, test caps, grants, and entry; `provide` layers replace services in tests; `sql.sqlite.Memory` and `MemoryWith` give isolated databases; `sql.sqlite.Open` sets WAL, synchronous normal, and foreign keys; `std.sys` provides file, environment, clock, random, standard stream capture, terminal, process, and signal services, with TTY `prompt_no_echo`; `pkg/yaml` is pure Blood; `pkg/sql` and `sql.sqlite` sit over pure Blood `bsqlite`.
- **Blood crypto signatures:** `std.crypto.argon2id` takes password, salt, memory KiB, iterations, parallelism, output length; AES GCM seal takes a separate 12 byte nonce and appends ciphertext then tag; SHA-256 and constant time compare are available; random bytes come from a `Random` service with live and fixed test layers; wipe helpers exist for arrays, vectors, and bytes.
- **Blood gaps and risks:** `std.cli` completion covers bash, zsh, and fish, not PowerShell; TTY no echo has a live layer only, so Vault wraps it in its own `PasswordPrompt` service with a scripted layer; process signatures found do not yet clearly expose inherited stdio spawn with wait and signal forwarding for `run`, so that is a required spike before the `run` build step is final; `bsqlite` support for the exact schema, FTS5 rank order, and WAL behavior needs the early compatibility spike; Blood crypto and TLS libraries are marked pre alpha and unaudited; the compiler has known ownership checker gaps.
- **Toolchain state:** Blood binary and toolchain 0.0.22 are installed at `~/.blood`, and RepoLint CI pins version 0.0.22. The workspace pins the same version so the reference patterns and package lock line up.
