# 0001. Blood workspace and modules

**Child of:** [0001. Vault local only Blood implementation](index.md)

## Summary

Vault becomes one Blood workspace at the repository root, pinned to Blood toolchain 0.0.22. The workspace has nine member packages under `packages/*`: domain, crypto, config, auth, store, sqlite, ui, cli, and the `vault` entry package. Each package owns one job, declares only the capabilities it needs, and is tested through its own interface with local stand ins for files, time, randomness, the terminal, the process layer, and SQLite.

The workspace keeps the old Go package boundaries where they earned their keep (domain, crypto, config, storage, CLI, formatters), removes the sync and Postgres layers, and adds two deep seams the Go tree lacked: `vault.sqlite` for connection, schema, backup, and restore work, and `vault.auth` for password policy and the no echo prompt.

## Context

The current repository is a Go 1.25.1 module. It has Cobra commands, Viper configuration, a 50 method `storage.Backend` interface, duplicate export code in the SQLite and Postgres backends, duplicate environment normalization in two CLI packages, and sync and Postgres code spread across CLI, storage, domain, and tests.

The Blood rewrite is local only. It keeps one encrypted SQLite file, one optional local SQLite backup, and the existing command surface. It drops Postgres, sync, tombstones, sync runs, storage roles, and the `.Net` capability.

The Blood compiler is pre alpha. The workspace therefore pins toolchain 0.0.22 and commits `package.lock`, and the build never relies on grants fetched from a remote package.

## Requirements

**User stories**

- As a maintainer, I can run `blood check`, `blood test`, `blood lint`, and `blood build vault.main -o ./vault` from the repository root and get one workspace with no hidden members or ambient capabilities.
- As a maintainer, I can read one package and know which services it may use, which packages it may call, and how its tests replace those services.
- As a security reviewer, I can confirm from `workspace.blood` and each `package.blood` that the binary has no network capability and no sync or Postgres member.
- As a contributor, I can add a test with `provide` layers and run it without a real home directory, real clock, real terminal, real process, or live database file.

**Acceptance criteria**

- **AC-W1** The repository root has `workspace.blood` with `members: ["packages/*"]` and `toolchain: "0.0.22"`. `blood check` from the root discovers all nine members, and an unknown member path fails the check.
- **AC-W2** Every member directory has `package.blood` with a unique package name, version `0.1.0`, and source directory. `packages/vault/package.blood` declares `entry: "vault.main"`. No member depends on a Postgres or sync package, and `package.lock` pins every official Blood package to tag `v0.0.22` with a content hash.
- **AC-W3** The workspace grant and member `caps` match the capability table in this spec. `.Net` is absent from every package, every dependency, and every workspace grant. A member that adds `.Net` fails `blood check` or review.
- **AC-W4** `vault.domain` and `vault.ui` declare no service needs. `vault.crypto` needs only `.Random`. `vault.config` needs only `.Fs` and `.Env`. `vault.auth` needs only `.Stdio` and `.Tty`. `vault.store` needs only `.Clock` and `.Random` plus `sql` with `.Clock`. `vault.sqlite` adds file and checkpoint work. `vault.cli` owns command dispatch and process work. The `vault` entry package is the only composition root.
- **AC-W5** `vault.main` pre scans help, version, and completion arguments before touching any database. Normal commands load configuration, then provide `std.sys.Clock.Live`, one `sql.sqlite.Open` or `sql.sqlite.Memory` layer, `vault.auth.PasswordPrompt.Live`, and `std.tasks.PoolTasks` around `vault.cli.dispatch(args)`. Tests call the same dispatch with `Memory`, `MemFs`, `Clock.Fixed`, `Random.Fixed`, `Stdio.Capture`, `Signals.Test`, `Process.Test`, and `PasswordPrompt.Scripted`.
- **AC-W6** Every package returns its own typed error values where a caller must branch, and uses a single result type for expected failures. No error value, debug output, or verbose line contains a secret value, derived key, or password. `vault.main` catches uncaught command failures, prints `vault: <message>` to standard error, and returns the exit code defined in the CLI spec.
- **AC-W7** Every package has a sibling `*_tests.blood` file in its source directory. Tests replace every external service with a `provide` layer, never read the developer home directory, never use the live clock, and never open a network socket. No package uses `ffi`, `std.Unsafe`, or raw system calls.
- **AC-W8** The workspace commits `package.lock` and a `blood-lint.json` that allows only the lint set the team approves. Continuous integration uses Blood 0.0.22 and runs `blood check`, `blood test`, `blood lint`, and `blood build vault.main -o ./vault`.
- **AC-W9** The old 50 method `storage.Backend` is replaced by role interfaces inside `vault.store` and `vault.sqlite`. No CLI file contains SQL, calls `bsqlite` or `sql.sqlite` directly, derives a key, or parses YAML. The only composition of live SQLite and configuration is in `packages/vault`.
- **AC-W10** A clean checkout builds the binary with `blood build vault.main -o ./vault`. `./vault --version` prints `0.1.0`, and `blood run vault.main -- --version` prints the same value without creating a vault file.
- **AC-W11** The workspace has no member, dependency, command, config key, or test for Postgres, sync, tombstones, sync runs, or storage roles. Old `storage.sync`, `storage.postgres`, and `storage.primary.host` style keys parse as ignored configuration and never open a socket.
- **AC-W12** Each module interface below can change its implementation without changing callers or tests outside that package, except for tests that assert compatibility fixtures owned by the storage spec.

## Options considered

**Option 1: nine member workspace with explicit capability caps (chosen).** Separate domain, crypto, config, auth, store, sqlite, ui, cli, and entry packages. Each package has a narrow interface and declared capabilities, and tests replace services through `provide`. This keeps locality for storage and UI work and makes the no network and no secret logging rules checkable in manifests.

**Option 2: one Blood package with several source files.** Simpler manifest and faster first build, but every file shares one capability set, so crypto, config, UI, and process code cannot be bounded separately. Tests also cannot prove that pure modules stay pure. Rejected because Vault handles secrets and the old monolith is the source of the current friction.

**Option 3: Go core with a thin Blood CLI.** Keeps the working Go engine and only rewrites the outer layer. Rejected by the product decision to convert to Blood and by the goal to remove CGO, Cobra, and the duplicated storage seams.

## Decision

**Chosen option: Option 1.**

Build one Blood workspace with members defined by `packages/*`. The only binary is `packages/vault` with `entry: "vault.main"`. Packages talk through the interfaces below, never through shared globals. The entry package owns startup and live service composition. Every other package is a leaf or a deep module with a test seam made of Blood services.

## Rationale

The workspace shape follows the deepen architecture findings: replace the mega backend with role interfaces behind one store seam, move environment normalization and command parsing into shared modules, put password prompting behind one service, and keep rendering pure. Blood's `needs` and `caps` turn those review rules into build checks. Splitting `store` and `sqlite` gives backup and restore one home and lets memory tests exercise repository behavior without touching files.

## Feature design

### Workspace layout

```text
workspace.blood
package.lock
blood-lint.json
packages/
  domain/package.blood     name: vault.domain
  crypto/package.blood     name: vault.crypto
  config/package.blood     name: vault.config
  auth/package.blood       name: vault.auth
  store/package.blood      name: vault.store
  sqlite/package.blood     name: vault.sqlite
  ui/package.blood         name: vault.ui
  cli/package.blood        name: vault.cli
  vault/package.blood      name: vault        entry: vault.main
```

Each package keeps its sources and sibling tests in its own `src` directory. The workspace has no `std`, `compiler`, `apps`, or `pkg` copy; official packages come from the pinned toolchain and lock file.

### Package graph and capabilities

| Package | Directory | Caps | Test caps | Workspace dependencies (with caps) | Official packages | Responsibility |
|---|---|---|---|---|---|---|
| `vault.domain` | `packages/domain` | none | none | none | none | Models, enums, validators, clock free value types |
| `vault.crypto` | `packages/crypto` | `.Random` | `.Random` | none | `std.crypto` | Argon2id, AES GCM envelope, checksum, constant time compare, random tokens |
| `vault.config` | `packages/config` | `.Fs`, `.Env` | `.Fs`, `.Env` | none | `yaml` (`.Blood`, no caps) | YAML loading, defaults, legacy key mapping, path expansion |
| `vault.auth` | `packages/auth` | `.Stdio`, `.Tty` | `.Stdio`, `.Tty` | none | none | Password policy, no echo prompt service and scripted test layer |
| `vault.store` | `packages/store` | `.Clock`, `.Random` | `.Clock`, `.Random`, `.Scheduler` | `sql` (`.Clock`), `vault.domain`, `vault.crypto` | none | Schema constants, role interfaces, repository, transactions, search, import and export mapping |
| `vault.sqlite` | `packages/sqlite` | `.Clock`, `.Random`, `.Fs`, `.Stdio` | `.Clock`, `.Random`, `.Fs`, `.Env`, `.Stdio`, `.Scheduler` | `sql` (`.Clock`), `sql.sqlite` (`.Clock`, `.Fs`, `.Stdio`), `vault.domain`, `vault.store` | none | File and memory open helpers, schema application and check, WAL checkpoint, backup, restore and rollback |
| `vault.ui` | `packages/ui` | none | none | `vault.domain` | none | Pure renderer, palette, masking, sanitizing, width and layout |
| `vault.cli` | `packages/cli` | `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Process`, `.Clock`, `.Random`, `.Scheduler` | same plus test layers | `sql` (`.Clock`), `vault.domain`, `vault.crypto`, `vault.config`, `vault.auth`, `vault.store`, `vault.ui` | none | Parser, command table, handlers, session unlock flow, `run` process handling, completion text |
| `vault` | `packages/vault` | `.Fs`, `.Env`, `.Stdio`, `.Tty`, `.Process`, `.Clock`, `.Random`, `.Db`, `.Scheduler` | same minus live files | all workspace packages as needed, `sql` (`.Clock`), `sql.sqlite` (`.Clock`, `.Fs`, `.Stdio`) | none | Entry point, argument pre scan, live layer composition, error to exit code mapping |

`.Net` is forbidden everywhere. No package uses the `Db` capability except the entry composition root that hosts SQLite; database work goes through `sql.sqlite`. The workspace file grants only the official packages needed to provide these capabilities. A draft grant block is:

```blood
Workspace {
  members: ["packages/*"],
  toolchain: "0.0.22",
  grants: [
    Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] },
  ],
}
```

`blood check` must validate this grant and member caps. If the compiler requires grants in a member manifest or wants a different `via` order, adjust the grant to the equivalent minimum and record it in the build notes, never by widening caps to all capabilities.

### Module interfaces

The interface is the test surface. These are the stable seams callers may use.

| Module | Interface summary | Hides | Callers and tests |
|---|---|---|---|
| `vault.domain` | Value types for project, environment, secret metadata, version, dump entry; validators `validate_project_name`, `validate_environment_name`, `validate_secret_key`, `validate_secret_value`; environment aliases `normalize_environment`; pure predicates for expiry and rotation buckets | No services, no I/O, no encryption | All packages and pure tests |
| `vault.crypto` | `new_vault_crypto(clock, random)`, `derive_key`, `auth_hash`, `encrypt_value`, `decrypt_value`, `checksum`, `verify_checksum`, `random_token`; all return typed crypto errors without plaintext | Argon2id parameters, salt and nonce lengths, base64 envelope, constant time compare, zeroizing | `vault.store`, CLI tests through store, crypto golden tests |
| `vault.config` | `load(path_opt) -> Config fails ConfigError`; `defaults()`; `primary_path()`, `backup_path()`; normalized view that keeps legacy `storage.type` and `storage.path` precedence and ignores sync keys | YAML parse tree, home expansion, role key merge, unknown keys | Entry and CLI config tests with `MemFs` and `Env.Fixed` |
| `vault.auth` | Policy `validate_password(str) -> PasswordError`; `PasswordPrompt` service with `Live` layer backed by `std.sys.Tty.prompt_no_echo` and `Scripted` test layer; `ask_new_password`, `ask_password`, `confirm_password` | TTY raw mode, trailing newline handling, bounded read, buffer zeroizing, retry text | CLI unlock, init, project commands; auth unit tests |
| `vault.store` | Role interfaces: Vault lifecycle (initialized, create, unlock, health, metadata), Projects and environments (list, get, create, delete, defaults), Secrets (list, get by key, set, delete, rotate, versions, search), Transfer (dump and import encrypted entries, plaintext export view, import plaintext entries). Every mutation runs in one transaction | SQL text, schema version check, joins, JSON columns, FTS5 queries, version bump, cascade, checksum, encryption wiring, timestamp rules | `vault.cli`, `vault.sqlite`, store tests on `sql.sqlite.Memory` and `MemoryWith` |
| `vault.sqlite` | `open_service(path, options)` and `memory_service(options)` layer builders; `apply_schema`, `is_initialized`, `check_health`; `snapshot_to(primary_service, dest_path)`, `restore_from(primary_path, source_path, force)` with validation, pre restore copy, verification, rollback | Connection pragmas, WAL mode, checkpoint before copy, temp files, atomic rename, permissions, rollback on failed verify | Entry composition, CLI backup and restore handlers, sqlite tests with `TempDir` and memory |
| `vault.ui` | Pure view structs and functions `render_help`, `render_error`, `render_secret`, `render_secret_list`, `render_project_list`, `render_environment_list`, `render_version_history`, `render_search`, `render_dashboard`, `render_diff`, `render_import_summary`, `render_export_note`, `render_backup_result`, `render_restore_result`, `render_run_dry`; each takes view, color mode, and width | SGR palette, sanitizing, display width, masking, alignment, sorting presentation, ANSI reset | CLI handlers and UI tests with `strip_sgr` and sanitizer cases |
| `vault.cli` | `dispatch(args, env) -> u8 fails CliError`; `parse` helpers for shared strict option grammar; one handler per command group; `run_child` process seam | Command table, flags, aliases, help text, usage errors, session unlock ordering, dry run redaction, direct versus shell execution, signal forwarding, child exit mapping | `vault` entry and CLI tests with fake layers |
| `vault` | `pub fn main() -> u8`; `pre_scan`, `build_runtime`, `execute` | Layer lifetime order, live versus test choice by entry only, uncaught error printing, restore special path that swaps databases without reopening stale handles | Binary only; smoke checks |

### Entry flow and service layers

`vault.main` does the following in order:

1. Read arguments with `std.os.args()`.
2. Answer `--help`, `-h`, `--version`, `-V`, and completion requests that need no vault or config. `vault version` with no path is a usage error and points to `--version`.
3. Load configuration from `--config` or `$HOME/.config/vault/config.yaml` with `vault.config.load`. Missing default config is fine. A missing explicit file or invalid YAML is a runtime error with exit code 1.
4. For restore, run a dedicated branch that opens the old primary only long enough to checkpoint, validates the backup, replaces the primary with verification and rollback, then invokes the normal command flow with the new file. The old connection is closed before replacement.
5. For every other command, provide the layer stack around `vault.cli.dispatch(args, runtime_env)`:

```blood
pub fn main() -> u8 needs {
  std.sys.Stdio, std.sys.Fs, std.sys.Env, std.sys.Tty,
  std.sys.Process, std.tasks.Scheduler,
} fails { vault.cli.CliError } {
  let args = std.os.args()
  // pre scan help, version, completion, config path
  let config = vault.config.load(path_opt)?
  let db_path = vault.config.primary_path(config)
  provide {
    std.sys.Clock.Live,
    sql.sqlite.Open(db_path, .{}),
    vault.auth.PasswordPrompt.Live,
    std.tasks.PoolTasks,
  } {
    vault.cli.dispatch(args, config)
  }
}
```

In tests, `sql.sqlite.Memory` or `MemoryWith` replaces `Open`, `std.sys.Clock.Fixed` or `Clock.Test` replaces live time, `std.sys.Random.Fixed` replaces randomness, `std.sys.MemFs` or `TempDir` replaces the file service, and `vault.auth.PasswordPrompt.Scripted` replaces the TTY. Commands never call the layers directly outside their declared needs.

### Error and effect rules

- Each package defines one error enum for caller visible failures plus precise variants where the CLI must choose a message or exit code.
- Functions that can fail declare `fails { PackageError }`. Expected absence, such as a missing secret, is a typed error variant, not a panic or empty success.
- Main maps input or usage errors to exit 2, lookup or runtime errors to exit 1, and success to exit 0. The `run` command maps a child exit status exactly as described in the CLI spec.
- Error messages describe the failed operation and the path or name, never a secret value, key, password, or decrypted buffer.
- Buffers holding passwords, keys, or decrypted values are zeroized with Blood's wipe helpers where ownership allows. Errors carry no slice that aliases a secret buffer.
- No package writes to standard output directly except through the CLI or the auth prompt. UI functions return strings; handlers print them once.

### Tests and layers

| Test area | Layers provided | Key checks |
|---|---|---|
| Domain | none | Validators, aliases, ID format, expiry and rotation buckets at exact boundaries |
| Crypto | `Random.Fixed` | Argon2id, auth hash, AES GCM envelope, checksum match Go fixtures and fail closed on tamper |
| Config | `MemFs`, `Env.Fixed` | Defaults, explicit file missing, legacy flat keys, ignored sync keys, bad YAML |
| Auth | `Stdio.Capture`, `PasswordPrompt.Scripted` or fake prompt | Policy matrix, no echo path wiring, mismatch retry, no TTY error |
| Store | `sql.sqlite.Memory`, `MemoryWith`, `Clock.Fixed`, `Random.Fixed` | Schema, CRUD, transactions, version bump, delete cascade, FTS5 search, search never decrypts |
| SQLite | `TempDir`, `Clock.Fixed`, `Random.Fixed` | Apply schema, WAL checkpoint before backup, 0600 mode, restore validation, failure rollback, old schema with sync tables |
| UI | none | Plain output, `strip_sgr(colored) == plain`, sanitizer removes ESC bytes, deterministic order, masking, width with wide text |
| CLI | memory SQLite, `MemFs`, `Clock.Fixed`, `Random.Fixed`, `Stdio.Capture`, `Env.Fixed`, `Process.Test`, `Signals.Test`, scripted prompt | Parser matrix, aliases, every command path, exit codes, dry run names only, child exit and signal mapping |
| Entry | memory SQLite and capture layers where callable | Help and version need no vault, error prefix, config error mapping, compose order |

### Build and test commands

| Command | Purpose |
|---|---|
| `blood check` | Validate workspace, manifests, caps, grants, and types |
| `blood test` | Run workspace tests with listed layers; zero matching tests exits 2 and is treated as a failure |
| `blood test -k <pattern>` | Focused test run during development |
| `blood lint` | Enforce the approved lint set in `blood-lint.json` |
| `blood build vault.main -o ./vault` | Build the local binary |
| `blood run vault.main -- <args>` | Run the binary from source |
| `blood pkg lock` | Regenerate `package.lock` after an intentional toolchain or official package change |

### Critical test scenarios

- **AC-W1, AC-W2**: root check lists all members; a temp copy with a missing member path or a duplicated package name fails.
- **AC-W3, AC-W4**: manifest inspection and check failure for `.Net`; domain and UI tests compile with no service layers; crypto test provides only `Random.Fixed`.
- **AC-W5**: entry help and version tests run with no database file created; a normal command receives memory SQLite and scripted prompt; dispatch under `provide` writes only to captured output.
- **AC-W6**: every failure path for each error variant prints `vault: <message>` and returns the expected code; a sentinel secret value does not appear in any error string or verbose line.
- **AC-W7**: repository search finds no `ffi`, `Unsafe`, or network service in workspace packages; tests pass with an empty fake home directory.
- **AC-W9**: static review and grep style check find no SQL keywords, `sql.sqlite`, `bsqlite`, or `std.crypto` calls in `packages/cli`; store tests do not reach past its interface for assertions.
- **AC-W11**: config test with legacy sync and Postgres keys loads without error; test process has no network layer; manifest scan finds no removed members.
- **AC-W12**: replacing `vault.ui` layout code changes no handler test except rendered expectations; replacing `vault.store` SQL keeps CLI tests green.

## Build plan

1. Create `workspace.blood`, `blood-lint.json`, and the nine `package.blood` manifests with names, source paths, dependencies, caps, and test caps. Run `blood check`.
   Satisfies **AC-W1**, **AC-W2**, **AC-W3**.
2. Add `vault.domain` types and validators with alias normalization and pure tests, then `vault.crypto` with Argon2id, AES GCM, checksum, and random token tests against captured fixtures.
   Satisfies **AC-W4**, **AC-W7**, **AC-W9**.
3. Add `vault.config` with YAML loading, defaults, path expansion, legacy keys, and ignored sync keys, then `vault.auth` with the policy and `PasswordPrompt` service plus Live and Scripted layers.
   Satisfies **AC-W4**, **AC-W6**, **AC-W7**.
4. Add `vault.store` role interfaces, schema constants, repository, search, and transfer mapping on memory SQLite, then `vault.sqlite` open, memory, schema apply, checkpoint, backup, and restore.
   Satisfies **AC-W4**, **AC-W7**, **AC-W9**, **AC-W12**.
5. Add `vault.ui` pure renderer and palette, then `vault.cli` shared parser, command table, handlers, session flow, and `run` process seam, with tests on fake layers.
   Satisfies **AC-W4**, **AC-W6**, **AC-W7**, **AC-W9**.
6. Add the `vault` entry package with pre scan, config load, `provide` stack, restore branch, error mapping, version, and binary smoke tests. Run build and version checks.
   Satisfies **AC-W5**, **AC-W8**, **AC-W10**.
7. Commit `package.lock`, add CI for toolchain 0.0.22 with check, test, lint, and build, and add the manifest guard tests for removed sync and network surfaces.
   Satisfies **AC-W2**, **AC-W8**, **AC-W11**.

## Consequences

**Positive**

- Capability limits are declared, reviewable, and checked by the compiler.
- Pure modules stay pure and fast to test; storage and UI tests use deterministic layers.
- The workspace layout mirrors the product's jobs and removes the old mega interface, duplicate normalization, and duplicate export code.
- A single entry package composes live services, so tests and production use the same dispatch seam.

**Negative or tradeoffs**

- Nine manifests add ceremony for small changes and require a working Blood toolchain lock.
- `vault.cli` still has several capabilities because it runs prompts and child processes. Splitting prompts into `vault.auth` and rendering into `vault.ui` keeps that set as small as the job allows.
- Official Blood packages are early pre alpha and may need targeted workarounds recorded as follow ups.
- The exact workspace grant syntax and some process spawn or signal APIs still need a compiler check during the first build slice.

**Neutral**

- Member package names use the `vault.*` prefix except the entry package `vault`.
- The workspace contains no Go module once cutover completes; compatibility fixtures remain.
- No TUI library is used; the renderer is plain styled text.
