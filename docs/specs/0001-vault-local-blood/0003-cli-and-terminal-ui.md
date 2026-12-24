# 0003. CLI and terminal UI

**Child of:** [0001. Vault local only Blood implementation](index.md)

## Summary

Vault keeps its command line interface and makes it predictable. One shared strict option parser replaces Cobra's per command flag magic. Every command has a short usage line, every failure prints `vault: <message>` to standard error with a clear exit code, and every user supplied string is sanitized before it reaches the terminal. Secret values are masked by default, machine output never contains color codes, and `run` returns the child process exit status instead of flattening it to 1.

The terminal UI is a pure Blood package. It takes view data, a color mode, and a width, and returns a string. It owns the RepoLint truecolor palette, display width handling, masking, and sanitization, so command handlers never build ANSI or pad text by hand.

## Context

The Go CLI uses Cobra for most commands and manual parsing for `run`. It has these confirmed defects and gaps:

- `--json` on `get` prints raw values without JSON escaping and ignores masking.
- `search` treats a backend error as a successful empty result, orders groups through Go maps, and accepts `--all` without using it.
- `delete` and `version` do not normalize environment aliases, although other commands do.
- `import --overwrite` can reuse the current version number and violate the unique version constraint.
- `run` removes every `--dry-run` token even after `--`, prints secret values in dry run output, and turns a child failure into exit code 1.
- `list` returns an error when no secrets exist instead of a clean empty result.
- Backup copies the raw SQLite file without checking WAL state, and restore overwrites the file without validation or safe rollback.
- There are no color controls, no sanitizing, and no tests for commands outside sync.

The RepoLint project at `~/Desktop/repolint` shows a working Blood CLI with manual dispatch, small exit helpers, strict option handling for `--flag value` and `--flag=value`, a pure renderer, a RepoLint truecolor palette, and tests that assert plain and colored output agree after stripping SGR.

## Requirements

**User stories**

- As a Vault user, I can run the commands I used before with the same names, aliases, and flags, plus clear help, and I get a distinct exit code for usage mistakes, runtime failures, and a child process command.
- As a user in a script or pipe, I get machine formats with no ANSI, valid JSON, deterministic order, and no secret values in logs or errors.
- As a user revealing a secret, I must pass `--show` or the matching command flag, and every other view masks it.
- As a user running a service, `vault run` injects secrets without leaking them to a shell when a direct executable exists, inherits the terminal, forwards interrupt and terminate signals, and exits with the child status.
- As a maintainer, I can test every command against memory SQLite, fake files, fake time, captured standard streams, fake signals, and a scripted password prompt.

**Acceptance criteria**

- **AC-C1** The binary keeps every retained command and alias from the command table below. `vault --help`, `vault -h`, and `vault help` print top level help to standard output and exit 0. `vault help <command>` and `<command> --help` print that command usage and exit 0. `vault` with no arguments prints top level usage to standard error and exits 2. `vault --version` and `vault -V` print `0.1.0` and exit 0 without opening a vault. `vault version` with no operand prints usage to standard error and hints `vault --version`, exit 2; with a path it lists secret history.
- **AC-C2** A single shared parser accepts `--flag value` and `--flag=value`, boolean flags without a value, short flags `-h`, `-V`, `-v`, `-o`, `-p`, `--` as end of options, and repeated single value options with the last value winning. Missing option values, unknown options, bad option values, unknown commands, and wrong operand counts fail with exit 2 before config load, password prompt, database open, or any write. Global options `--config`, `--verbose` or `-v`, `--color`, and `--no-color` work before or after the command name and before `--`. After `--`, every token is a literal operand.
- **AC-C3** Exit codes are 0 for success, control output, help, version, completion, empty list or search, and a successful dry run. Exit 1 is for a runtime or lookup failure, including unreadable explicit config, invalid YAML, database open or schema error, wrong password, missing project, environment, or secret, file I/O error, failed import without skip errors, failed backup or restore, and process start failure. Exit 2 is for usage errors as listed in AC-C2 and invalid or conflicting option combinations. `vault run` exits with the child process status exactly as defined in AC-C18, even when the child status is 2.
- **AC-C4** `vault init` has no operands or options beyond global options. It refuses an existing initialized vault with a clear runtime error and exit 1. Otherwise it asks twice for a new master password through `vault.auth`, enforces the policy of at least 8 characters with an uppercase letter, a lowercase letter, a digit, and a special character, retries on mismatch without writing, creates schema version 1, and exits 0. Password input never echoes and never falls back to buffered standard input when no terminal is available.
- **AC-C5** Every command that needs the master password asks once through the `vault.auth.PasswordPrompt` service and unlocks through `vault.store`. Wrong password prints a clear `vault: ...` message, exits 1, and leaves the database byte for byte unchanged. A missing vault prints a hint to run `vault init` and exits 1. With no terminal, the prompt fails with a clear error and exit 1 before any input is read from a pipe.
- **AC-C6** `vault set <project>/<environment>/<key> [value]` keeps `--type` (default `generic`), `--tags`, `--expires-in`, and `--rotate-after`. Tags accept repeated flags and comma separated values. Durations accept Go style values such as `24h` and day values such as `7d`. A new project is created with development, staging, and production environments, and production is protected. The environment in the path must exist after project creation. Setting an existing key bumps the secret version and inserts a version row inside one transaction. The command prints metadata only, never the value.
- **AC-C7** `vault get <project>/<environment>/<key>` accepts `--show` and `--json`. Human output masks the value as `**********` unless `--show` is passed. JSON output is encoded by `std.json`, includes at least `key`, `value`, `type`, and `version`, and uses the same masked value unless `--show` is passed. Expiry and rotation warnings use the injected clock. No raw value appears in an error, verbose line, or log.
- **AC-C8** `vault list` and `vault ls` have three forms: no operand lists projects, one project operand lists its environments, and `<project>/<environment>` lists secret metadata without values. Lists sort by name, then environment, then key. An empty result prints a short empty message and exits 0. Wrong path shape exits 2; missing project, missing environment, or missing project path exits 1.
- **AC-C9** `vault delete <project>/<environment>/<key>` normalizes the environment alias, deletes the secret and all its version rows in one transaction, writes no tombstone, and reports success without values. Missing project, environment, or secret exits 1. The old alias bug where `dev` failed on delete is fixed and covered by a test.
- **AC-C10** `vault project` and `vault pr` keep `create <name>`, `list` and `ls`, and `delete` and `rm <name>`. Create creates development, staging, and production environments with production protected, rejects duplicate names with exit 1, and validates the project name. Delete prompts for the master password, removes the project and its environments, secrets, and versions through foreign key cascade, and reports success without values.
- **AC-C11** `vault version <project>/<environment>/<key>` normalizes the environment alias, lists version history newest first with version, timestamp, actor, and metadata checksum only, and never prints values. Missing project, environment, or secret exits 1. The alias bug is fixed.
- **AC-C12** `vault rotate <project>/<environment>/<key>` keeps `--length` (default 32, measured in random bytes, must be a positive integer up to 1024), `--value`, `--tags`, and `--type`. Without `--value` it generates standard padded base64 from the crypto module's random source for the requested byte length. With `--value` it validates the value through the same rule as `set`. It records a new version in one transaction and prints only metadata and status.
- **AC-C13** `vault import <project>/<environment> <file>` keeps `--format` (`env`, `json`, `yaml`, auto detected from extension when omitted), `--overwrite`, `--skip-errors`, and root `--verbose`. The project and environment must already exist. The input shape matches the format produced by `export` during the compatibility window and is locked by fixtures. Without `--overwrite`, an existing key is an error. With `--overwrite`, the key receives the next version and a valid version row, fixing the unique constraint bug. Without `--skip-errors`, any invalid entry aborts with no writes and exit 1. With `--skip-errors`, valid entries commit and each rejected entry prints a warning without its value; if no valid entry remains, exit 1. Unknown format or extension exits 2; missing input file exits 1.
- **AC-C14** `vault export <project>/<environment>` keeps `-o` or `--output` (required), `--format` (`env`, `json`, `yaml`, auto from extension when omitted), `--mask`, and `--include-meta`. `--include-meta` applies only to JSON and YAML; with env it is a usage error exit 2. Formats and metadata fields match the Go export shapes locked by fixtures. `--mask` replaces every value with exactly `********`. Plaintext export prints a short warning to standard error unless masked, never prints values to standard output, writes atomically with mode 0600 where the OS supports it, and reports the path. Unknown format exits 2; write failure exits 1.
- **AC-C15** `vault search <query>` and `vault find <query>` keep `--project` or `-p`, `--all`, and `--limit` (default 50, positive integer). With neither `--project` nor `--all`, search covers all projects. `--all` is accepted as the explicit all project form and conflicts with `--project` with exit 2. Search uses metadata and FTS5 only and never decrypts values. Results sort by project, environment, and key. When results exceed the limit, the command prints the first limit results and a deterministic note. An empty result prints a short message and exits 0. A backend error prints `vault: <message>` to standard error and exits 1. A non positive limit or non integer value exits 2.
- **AC-C16** `vault show [project]` prints a dashboard from metadata only, with sorted counts for projects, environments, and secrets, secrets expiring within 7 days, secrets needing rotation, and secrets updated in the last 24 hours, using the injected clock. Missing project exits 1. Empty vault prints zero counts and exits 0. No value appears.
- **AC-C17** `vault diff <left> <right>` accepts `project/environment` plus an environment (`proj/dev prod` form) or two full paths (`proj/dev proj/prod` form), normalizes both environments, and compares secret metadata checksums without decrypting. Output sorts by key, uses `=`, `~`, `+`, and `-` as in Go, and reports missing project or environment with exit 1. Wrong path shape or mismatched projects in the short form exits 2.
- **AC-C18** `vault run` has the form `run [--dry-run] <project>/<environment> -- <command> [args...]`. Only `--dry-run` tokens before the first `--` are options; a `--dry-run` after `--` is passed to the child. The `--` separator is required, the path must have exactly two nonempty parts, and the environment alias is normalized. A missing project, environment, no secrets, or a failed decrypt exits 1. Dry run prints the count of secrets, the command, and variable names only, never values, then exits 0 without starting the child. Otherwise the child inherits standard input, output, and error, and receives the parent environment with every secret injected as `KEY=VALUE`, replacing any inherited value of the same name. If the first command token resolves to an executable, it runs directly with the remaining arguments and no shell parsing. Otherwise the command is passed through the POSIX shell from `SHELL` (zsh, bash, fish, or sh) or the Windows shell from `COMSPEC` or `PSModulePath` (powershell or cmd) with correct quoting. Interrupt and terminate signals are forwarded to the child. The command exits with the child status exactly; on POSIX a child killed by signal N maps to 128 + N. A start failure exits 1. No secret value appears in dry run output, error text, or verbose text.
- **AC-C19** `vault completion <shell>` supports `bash`, `zsh`, `fish`, and `powershell` and prints a plain completion script to standard output with exit 0. Unknown shell or missing shell exits 2. The script covers commands, aliases, and options including `--`, and contains no ANSI. Completion output never opens a vault.
- **AC-C20** `vault.ui` is a pure module with no service needs. It implements the RepoLint truecolor palette from the table below, `paint`, `strip_sgr` compatible reset (`\x1b[0m`), single line sanitizing (`ESC` to `␛`, CR, LF, and TAB to a space, other C0 and C1 controls removed), display width using `std.text.str_width`, not byte length, masking, truncation, and alignment. User controlled fields are sanitized in every rendered view. Output is deterministic for the same view, color mode, and width.
- **AC-C21** Color mode follows the global `--color auto|always|never` and `--no-color` options and the `NO_COLOR` environment variable. Auto enables color only when standard output is a terminal and `NO_COLOR` is absent, using `std.sys.ColorMode.is_enabled` or `std.sys.Stdio.is_tty` as available. `always` forces color; `never` and `--no-color` disable it. When color is off, no ESC byte appears in any Vault output. Machine formats, completion scripts, and `get --json` never contain ANSI in any mode. An invalid `--color` value exits 2.
- **AC-C22** Secret hygiene is enforced across commands: no command writes a secret value to standard output or standard error except `get --show` and `run`'s child environment, no verbose flag reveals a value, masked views use the fixed masks from this spec, and decrypted or password buffers are wiped where Blood ownership allows. A test feeds a sentinel value through every command and asserts it never appears in captured output or errors.

## Options considered

**Option 1: manual command dispatch, shared strict parser, and pure renderer (chosen).** Keep total control over help text, `--` handling for `run`, aliases, exit codes, and completion output. A small parser module prevents each command from inventing its own loop. `vault.ui` renders all human output so masking and sanitizing have one home.

**Option 2: `std.cli` derived commands.** Less parser code, but `std.cli` does not provide PowerShell completion, its parser shape is harder to bend around `run` with its child arguments and `--`, and the team wants per group usage plus strict validation of missing option values. Rejected for now; it can be revisited when `std.cli` is more complete.

**Option 3: keep a TUI library or `pkg/terminal`.** Gives widgets and terminal control, but needs FFI and is heavy for a line based secrets tool. Rejected; plain ANSI text and one no echo prompt from `std.sys.Tty` cover the need.

## Decision

**Chosen option: Option 1.**

Implement one parser in `vault.cli` with declarative option specs shared by help and parsing. Dispatch is a manual table in `vault.cli.dispatch`, invoked by `vault.main`. Handlers own only argument semantics and orchestration; they call `vault.store` and `vault.sqlite`, and pass view data to `vault.ui`. The `vault.ui` package owns the RepoLint palette, sanitizing, masking, display width, and output layout.

## Rationale

This preserves the familiar surface while fixing the defects the Go CLI accumulated. A shared parser makes exit code 2 mean one thing, removes duplicate option loops, and makes help and tests exhaustive. A pure renderer makes visual output testable and keeps sanitization and masking from depending on which command forgot them. Treating `run` as a process supervisor with exact child exit status matches how wrappers such as `env` and `timeout` behave.

## Feature design

### Command surface

Global options: `--config <file>` (default `$HOME/.config/vault/config.yaml`), `--verbose` or `-v`, `--color auto|always|never`, `--no-color`, `--help` or `-h`, and `--version` or `-V`. Global options are accepted before or after the command name and before `--`. `--no-color` is equivalent to `--color never`; if both appear, the last one wins.

| Command | Aliases | Syntax and operands | Options | Notes |
|---|---|---|---|---|
| `help` | none | `help [command]` | global | Prints top level or command usage to stdout, exit 0 |
| `init` | none | `init` | global | Creates vault and schema, asks new password twice |
| `set` | none | `set <proj>/<env>/<key> [value]` | `--type`, `--tags`, `--expires-in`, `--rotate-after` | Value prompted through auth if omitted; metadata only output |
| `get` | none | `get <proj>/<env>/<key>` | `--show`, `--json` | Masked unless `--show`; JSON encoded by `std.json` |
| `list` | `ls` | `list [project]` or `list <proj>/<env>` | global | Projects, environments, or secret metadata; empty is success |
| `delete` | none | `delete <proj>/<env>/<key>` | global | Deletes secret and versions in one transaction, no tombstone, env normalized |
| `project` | `pr` | `project create <name>`, `project list`, `project delete <name>` | global | `list` alias `ls`, `delete` alias `rm`; default environments |
| `version` | none | `version <proj>/<env>/<key>` | global | Secret history; binary version is `--version`; env normalized |
| `rotate` | none | `rotate <proj>/<env>/<key>` | `--length`, `--value`, `--tags`, `--type` | Random standard padded base64 of length bytes or explicit value |
| `import` | none | `import <proj>/<env> <file>` | `--format`, `--overwrite`, `--skip-errors`, root `--verbose` | All or valid entries commit transaction; fixes version bump |
| `export` | none | `export <proj>/<env>` | `-o` or `--output`, `--format`, `--mask`, `--include-meta` | Atomic 0600 write, plaintext warning, values never to stdout |
| `search` | `find` | `search <query>` | `--project` or `-p`, `--all`, `--limit` | Metadata only, sorted, errors exit 1 |
| `show` | none | `show [project]` | global | Dashboard from metadata using injected clock |
| `diff` | none | `diff <left> <right>` | global | Checksum comparison, sorted markers `= ~ + -` |
| `run` | none | `run [--dry-run] <proj>/<env> -- <command> [args...]` | `--dry-run`, global before `--` | Child env injection, direct or shell, signals, exact child exit |
| `backup` | none | `backup` | `-o` or `--output` | Consistent snapshot including WAL, 0600, configured default when `-o` omitted |
| `restore` | none | `restore <file>` | `--force` | Validates, pre restore copy, verifies, rollback on failure |
| `completion` | none | `completion <shell>` | global | bash, zsh, fish, powershell plain scripts |
| `--version` | `-V` | `vault --version` | none | Prints `0.1.0` without opening vault |

### Parser rules

- A token starting with `--` before the terminator is a long option. It matches `--name=value` or `--name value`; boolean options reject an attached value unless it is `true` or `false`.
- A token starting with one dash is a short option. `-o value`, `-p value`, `-v`, `-h`, and `-V` are supported. Short boolean bundles such as `-vh` are not required; unknown short option or attached text for short value option is exit 2.
- Global options may appear in any position before `--`, including after command operands. Command options appear only for that command. Unknown option, missing value, or value for boolean that is not `true` or `false` is exit 2.
- `--` ends option parsing. For `run`, the first `--` separates the Vault path from the child command and all following tokens are preserved exactly. For other commands, operands after `--` are treated as positional, so a value beginning with a dash can be passed to `set` or `rotate`.
- Repeated single value option uses the last occurrence. Repeated boolean stays true. Repeated `--tags` accumulates values; each value is split on commas and empty items are dropped.
- Help is recognized before validation of other options only when `--help` or `-h` is present before `--`; help prints usage and exits 0. `--version` at root level prints the binary version and exits 0; if supplied after a command name, it is treated as an unknown option for that command unless that command lists it.
- Usage errors print a one line message and the relevant usage synopsis to standard error with the `vault: ` prefix, then exit 2.

### Exit codes and error output

| Code | Meaning | Examples |
|---|---|---|
| 0 | Success or control output | Help, `--version`, completion, empty list or search, successful dry run, child exit 0 |
| 1 | Runtime or lookup failure | Explicit config missing, YAML invalid, DB open or version error, wrong password, missing project, environment, secret, or version, I/O error, import failure, backup or restore failure, failed child start |
| 2 | Usage error | Unknown command, unknown option, missing option value, bad option value, wrong operand count, bad path shape, conflicting options, invalid format or color value, missing explicit shell for completion |
| Child status | `vault run` only | Exact child exit status; on POSIX signal N becomes 128 + N |

Every error line starts with `vault: ` and goes to standard error. When color is enabled the prefix and message may use the error red palette with reset; when color is off the line is plain. A hint line may follow, indented and plain, with no secret. Help and normal output go to standard output. Errors never include decrypted buffers.

### Terminal UI contract

Palette functions follow RepoLint's truecolor SGR codes and reset with `\x1b[0m`:

| Role | SGR foreground | Glyph | Use |
|---|---|---|---|
| error | `\x1b[38;2;255;40;68m` | `✖` | Failure marker, error prefix |
| warn | `\x1b[38;2;227;171;85m` | `⚠` | Expiry, rotation, plaintext, skip warnings |
| note | `\x1b[38;2;147;174;196m` | `·` | Hints, links, secondary notes |
| ok | `\x1b[38;2;124;138;112m` | `✓` | Success marker |
| bold | `\x1b[38;2;237;236;231m` | none | Titles and primary fields |
| dim | `\x1b[38;2;153;148;140m` | none | Secondary text |
| rail | `\x1b[38;2;91;87;81m` | none | Table rails and dividers |
| label | `\x1b[38;2;169;184;148m` | none | Field labels |

Color selection precedence: explicit last occurrence of `--color` or `--no-color` wins; otherwise `auto` uses `std.sys.ColorMode.is_enabled` when that reflects terminal and `NO_COLOR`, falling back to `Stdio.is_tty` plus `NO_COLOR` absence. Machine formats and completion ignore color. Plain output and colored output stripped of SGR must be byte equal for the same view and width.

Sanitizing runs on every user controlled string before padding or wrapping: `ESC` becomes `␛`, carriage return, line feed, and tab become one space each for single line cells, other C0 and C1 controls are removed, and width is computed with `std.text.str_width`. Multiline bodies are split only by the renderer before sanitizing each cell. Secret metadata such as project names, keys, tags, types, and actor names is user controlled.

Masking: human `get` uses `**********`; `export --mask` keeps `********` for compatibility; list, search, version, show, diff, rotate, set, delete, backup, and restore never contain values; `run --dry-run` prints variable names only. Only `get --show` prints a revealed value, and `get --json` reveals it only with `--show`.

### Run process seam

`vault.cli` takes the process and signal services through `needs` and isolates the child launch behind `run_child(request) -> RunOutcome`. The outcome is one of `Exited(code)`, `Signaled(signal)`, or `StartFailed(message)`. The handler formats dry run and maps outcome to exit status. Signals are watched with `Signals.open` and forwarded to the child process handle; if the available `std.sys` API cannot create an inherited stdio child with a waited process id and signal forwarding on a target platform, the build slice stops and reports the gap instead of adding FFI or `Unsafe`. Windows uses the same seam with platform specific shell selection and exit code mapping. Tests provide `Process.Test` and `Signals.Test` to prove arguments, environment, direct versus shell choice, forwarding, and outcome mapping without launching real processes.

### Value sourcing

| Action or value | Source |
|---|---|
| Current user for `created_by` and `updated_by` | `vault.config` resolved actor or `std.sys.Env` user, injected into store |
| Timestamps for secrets, versions, dashboard buckets | `std.sys.Clock` from layer stack |
| Random IDs, salts, nonces, random token bytes | `std.sys.Random` through `vault.crypto` |
| Config path | `--config`, else `$HOME/.config/vault/config.yaml` |
| Vault and backup paths | `vault.config` defaults, legacy keys, `storage.primary.path`, `storage.backup.path` |
| Backup file name when path needs timestamp | Configured backup path or current directory plus `vault-backup-YYYYMMDD-HHMMSS.db` from injected clock |
| Password | `vault.auth.PasswordPrompt` service |
| Color mode | Last `--color` or `--no-color`, else `NO_COLOR` and terminal check |
| Terminal width | `std.sys.Tty.winsize` when live and width is needed, else fixed default 96 |
| Child shell | Vault `SHELL`, `COMSPEC`, `PSModulePath` environment values |
| Completion text | Static module data from the option and command specs |
| Help text | Command and option specs shared with parser |

### Key invariants

- Usage validation completes before any config read, password prompt, vault open, or file write.
- Environment normalization is called from one domain function in every command path, including delete and version.
- Every list, search, diff, and dashboard render sorts its data before limiting or formatting.
- No command prints a secret value except `get --show`; no error or verbose line prints one.
- Every write command that changes secret state uses one store transaction; import without skip errors writes nothing on any invalid entry.
- `run` passes a leading dash value after `--` untouched, and injects secrets only into the child environment, not into Vault's own output.
- Colored and plain renderers share layout and differ only by SGR wrappers; sanitized fields contain no control bytes.
- `vault.ui` never reads services, never writes output, and never inspects storage or crypto.
- Build and test commands use only Blood toolchain 0.0.22 and workspace packages.

### Security model

The local user is trusted to read the vault file. Passwords are read without echo through `vault.auth` and zeroized after key derivation. Secret values are masked in all default views and never logged. Export is plaintext by explicit choice and warns; masked export contains the fixed mask only. Backup and export files use mode 0600 where supported. `run` passes secrets through process environment only, avoids a shell when a direct executable resolves, and keeps dry run limited to names. ANSI sanitizing prevents terminal escape injection from project names, keys, tags, paths, and error text. Color output obeys `NO_COLOR` and explicit disabling.

### Critical test scenarios

- **AC-C1, AC-C2**: table driven parser tests cover every command, alias, global option position, `--flag=value`, short flags, repeated flags, `--` literal operands, missing value, unknown option, bad boolean value, and invalid color. Help and version tests capture output and assert no database or prompt call.
- **AC-C3, AC-C22**: each handler error path asserts exact exit code, `vault: ` prefix, and absence of a sentinel secret value in captured standard output, standard error, and verbose text.
- **AC-C4, AC-C5**: init policy matrix, mismatch retry, existing vault refusal, wrong password unchanged file check, missing vault hint, no terminal failure with captured empty stdin.
- **AC-C6, AC-C7, AC-C12**: set create and update bump version, tag and duration parsing, rotate length and explicit value, masked get human and JSON, proper escaping of quotes and newlines in JSON, `--show` reveals only get.
- **AC-C8, AC-C9, AC-C10, AC-C11, AC-C16, AC-C17**: sorted outputs, empty success, env alias normalization for delete and version, project default environments and protected production, delete cascade no tombstone, version metadata, dashboard clock boundaries, diff marker cases and both path forms.
- **AC-C13, AC-C14**: fixtures for env, JSON, YAML import and export; overwrite creates version plus one and version row; skip errors partial commit; non skip rollback; include meta rejected for env; mask output exact; 0600 file mode; warning on plaintext; no stdout value leak.
- **AC-C15**: backend error returns exit 1 instead of empty success; deterministic order across repeated runs; limit note; project filter, all flag conflict; metadata only decrypt counter assertion.
- **AC-C18**: parser keeps `--dry-run` after `--`; dry run lists names only; direct executable versus shell fallback arguments preserved; inherited environment override; signal forward; child exit codes 0, 1, 2, and signal mapping; start failure; no secret in output or errors.
- **AC-C19**: completion for four shells, unknown shell exit 2, no ANSI, no vault open.
- **AC-C20, AC-C21**: strip SGR equals plain; palette values; ESC and control sanitizer; wide Unicode alignment; color auto with fake TTY and `NO_COLOR`; `always` on pipe; `never` and `--no-color` no ESC; machine formats no ANSI in always mode.

## Build plan

1. Add `vault.ui` palette, paint, strip, sanitizer, width, mask, and basic help, error, table views with pure tests.
   Satisfies **AC-C20**, **AC-C21**.
2. Add `vault.auth` password policy and `PasswordPrompt` Live and Scripted layers, and the shared parser in `vault.cli` with declarative command and option specs, aliases, help generation, and completion text.
   Satisfies **AC-C1**, **AC-C2**, **AC-C4**, **AC-C5**, **AC-C19**.
3. Wire entry pre scan, help, version, config errors, dispatch, and error prefix with exit code tests.
   Satisfies **AC-C1**, **AC-C2**, **AC-C3**.
4. Implement project, init, set, get, list, delete, version, rotate, and show handlers against `vault.store` with masking, sorting, alias tests, and transaction checks.
   Satisfies **AC-C4**, **AC-C6**, **AC-C7**, **AC-C8**, **AC-C9**, **AC-C10**, **AC-C11**, **AC-C12**, **AC-C16**, **AC-C22**.
5. Implement search, diff, import, export, backup, and restore handlers with sorted metadata behavior, fixture shapes, atomic writes, warnings, and rollback tests.
   Satisfies **AC-C13**, **AC-C14**, **AC-C15**, **AC-C17**, **AC-C22**.
6. Implement `run` parser special case, dry run redaction, shell selection, direct exec, process and signal seam, outcome mapping, and tests with fake process and signal layers; verify the available Blood spawn and signal API before finalizing this step.
   Satisfies **AC-C2**, **AC-C18**, **AC-C22**.
7. Finish renderer layouts for all views, deterministic plain and colored tests, sanitizer coverage on every user field, and the sentinel secret sweep across all commands and verbose mode.
   Satisfies **AC-C19**, **AC-C20**, **AC-C21**, **AC-C22**.

## Consequences

**Positive**

- Exit codes, help, parser errors, masking, and sanitizing become uniform and testable.
- Revealed values require an explicit flag, JSON is valid, and dry run no longer leaks secrets.
- `run` behaves like a proper process wrapper and returns the child status.
- Renderer and parser are deep modules with small interfaces; command handlers become thin orchestration.

**Negative or tradeoffs**

- A custom parser and completion text are code the team owns, including four completion scripts.
- Some Go behaviors change on purpose: empty list is success, `get --json` masks unless `--show`, `run` passes child status, and search errors exit 1. Scripts that depended on old behavior need a note in the migration docs.
- `run` depends on Blood process and signal APIs that need a spike before that build step is final.
- `vault.cli` carries several capabilities because it coordinates prompts, terminal output, and child processes.

**Neutral**

- The TUI and terminal FFI packages are not used.
- Human output remains English text with simple ASCII and a small set of glyphs; machine formats stay plain.
- `completion powershell` is a static script owned by Vault because `std.cli` does not provide one.
