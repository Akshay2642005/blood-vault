---
title: "Command reference"
description: "Reference for every Vault command, global option, alias, syntax form, exit code, and masking rule, verified against the CLI implementation and help text."
---

This page documents the full Vault 0.1.2 command surface, checked against `packages/ui/src/help.blood`, `packages/cli/src/cli.blood`, and command handlers in `packages/cli/src/commands.blood`.

## Synopsis

```text
vault <command> [options]
```

Run `vault help` or `vault --help` for the built-in help text. `vault` with no arguments prints help to standard error and exits `2`.

## Global options

Global options are accepted before or after the command name, before `--`. Both `--flag value` and `--flag=value` forms are accepted for value options. Boolean options take no value or `=true` / `=false`; any other attached value is a usage error.

| Option | Behavior |
|---|---|
| `--config <file>` | Config file path. Default `$HOME/.config/vault/config.yaml`. Missing explicit file or invalid YAML exits `1`. |
| `--color <auto\|always\|never>` | Color mode. `auto` uses color only when standard output is a terminal and `NO_COLOR` is absent. Invalid value exits `2`. |
| `--no-color` | Disables color. Overrides color mode. |
| `--help`, `-h` | Prints top-level help to standard output and exits `0` before loading config or opening a vault. |
| `--version`, `-V` | Prints `0.1.2` and exits `0` before loading config or opening a vault. |

Short options supported by the parser are `-o` (`--output`), `-p` (`--project`), `-v`, `-h`, and `-V`. Short option bundles such as `-vh` are not supported. Repeated single-value options keep the last value; repeated boolean flags stay true; repeated `--tags` accumulate.

`--` marks the end of global and command option parsing. For `vault run`, the first `--` separates Vault arguments from the child command. For other commands, tokens after `--` are not accepted as operands and produce a usage error.

:::note
`--help` / `-h` and `--version` / `-V` are handled as global exits. They print the top-level help or binary version rather than per-command usage.
:::

## Command summary

| Command | Aliases | Purpose |
|---|---|---|
| `init` | — | Initialize a new vault |
| `unlock` | `--ttl <duration>` | Unlock with Touch ID or password and create a TTL session |
| `lock` | `--forget` | Clear the active session, and with `--forget` clear Touch ID enrollment and legacy master items |
| `register` | — | Enroll this vault for Touch ID unlock |
| `meta` | — | Edit secret type, tags, notes, expiry, or rotation metadata without a value |
| `set` | — | Create or update a secret |
| `get` | — | Read a secret, masked by default |
| `list` | `ls` | List projects, environments, or secrets |
| `delete` | `rm` | Delete a secret |
| `project` | `pr` | Create, list, or delete projects |
| `version` | — | Show secret version history |
| `rotate` | — | Replace a secret value with a random token or explicit value |
| `import` | — | Import secrets from env, JSON, or YAML |
| `export` | — | Export secrets to env, JSON, or YAML |
| `run` | — | Run a command with secrets in its environment |
| `search` | `find` | Search secret metadata |
| `show` | — | Show a local metadata dashboard |
| `diff` | — | Compare secret metadata between environments |
| `upgrade` | `--check`, `--apply` | Check or explicitly upgrade vault envelope format |
| `backup` | — | Make a consistent local SQLite backup |
| `restore` | — | Restore from a backup file |
| `completion` | — | Print a shell completion script |
| `help` | — | Print top-level help |

## Options and errors

- Unknown options, missing option values, bad option values, wrong operand counts, and bad path shapes exit `2` before any config load, prompt, or database write.
- Every error line starts with `vault: ` and goes to standard error.
- Errors never include secret values, passwords, derived keys, or decrypted buffers.
- Missing projects, environments, secrets, or files exit `1`.
- Commands that need data call the unlock flow once and use the same session for the whole command.

## init

```text
vault init
```

Creates a new schema version 1 vault at the configured primary path.

- Takes no operands or command options.
- Refuses an existing initialized vault with `vault: vault is already initialized`, exit `1`.
- Prompts twice with echo disabled for the new master password.
- Enforces at least 8 characters with an uppercase letter, a lowercase letter, a digit, and a special character.
- Mismatch or weak password fails with exit `1` without writing the vault.
- On success writes metadata, salt, auth hash, legacy-compatible schema, and caches master and session keys in the macOS Keychain (best effort).
- Prints `✓ Vault initialized successfully`.

## unlock

```text
vault unlock
```

- Uses a valid session, otherwise Touch ID when enrolled, otherwise prompts for the master password and creates a TTL session. `--ttl` accepts `s`, `m`, `h`, or `d`.
- Otherwise prompts for the master password with echo disabled, caches both keys, and prints `Vault unlocked`.
- Takes no operands or options.

See [Unlock, lock & Keychain](/docs/guides/unlock-and-keychain).

## lock

```text
vault lock [--forget]
```

- Deletes the active session item; `--forget` also deletes Touch ID enrollment and legacy master items.
- `--forget` also clears the cached master key.
- Does not require or modify the vault database.
- Prints `Vault locked`.
- With the Keychain disabled, performs no Keychain operations.

## register

```text
vault register
```

Prompts for the master password and enrolls the vault DEK for Touch ID unlock.

- Fails if the vault is not initialized.
- Fails with `keychain is disabled; cannot register this vault` when `VAULT_NO_KEYCHAIN` is enabled.
- Requires the signed Keychain helper and an envelope v2 vault.
- Prints `Vault registered on this machine`.

## set

```text
vault set <project>/<environment>/<key> [options]
```

Creates a new secret or updates an existing key.

| Option | Value | Default |
|---|---|---|
| `--type <type>` | `generic`, `api_key`, `password`, `ssh_key`, `oauth_token`, `certificate`, `database_url` | `generic` |
| `--tags <list>` | Comma-separated tags; may be repeated | none |
| `--expires-in <duration>` | Positive integer plus `d`, `h`, `m`, or `s` | none |
| `--rotate-after <duration>` | Positive integer plus `d`, `h`, `m`, or `s` | none |

- Path must have exactly three segments. Environment aliases are normalized.
- If `value` is omitted, prompts `Enter secret value:` with echo disabled. Empty values fail with exit `1`.
- If the project does not exist, it is created with default environments using the current actor.
- The environment must exist in the project.
- New secrets start at version `1`. Updates bump version by one and insert a version row.
- Output is metadata only: `✓ Secret created: <path>` or `✓ Secret updated: <path>`. The value is never printed.
- On update, type defaults to `generic` and tags default to empty unless flags are repeated. Existing expiry and rotation timestamps are preserved once set.

Examples:

```sh
vault set myapp/development/API_KEY --type api_key --tags backend,api
vault set myapp/dev/DB_PASSWORD --type password
vault set myapp/prod/STRIPE_KEY --expires-in 90d --rotate-after 30d
```

## get

```text
vault get <project>/<environment>/<key> [--show] [--json]
```

Reads one secret.

| Option | Behavior |
|---|---|
| `--show` | Reveal the value. Without it, human output masks with `**********` and JSON uses `**********`. |
| `--json` | Print one JSON object with fields `key`, `value`, `type`, `version`. |

- Human output shows key, type, version, created and updated timestamps, tags if present, and value.
- The value is masked as `********** (use --show to reveal)` unless `--show` is passed.
- JSON output escapes strings and never includes ANSI color codes. It masks unless `--json` is combined with `--show`.
- Displayed fields are sanitized; ESC becomes `␛`, line breaks and tabs collapse to spaces, and other control bytes are dropped.
- Missing project, environment, or secret exits `1`.

Examples:

```sh
vault get myapp/development/API_KEY
vault get myapp/development/API_KEY --show
vault get myapp/development/API_KEY --json --show
```

## list

```text
vault list [project[/environment]]
vault ls [project[/environment]]
```

Lists metadata without secret values. Uses only the global options.

| Form | Output |
|---|---|
| `list` | Projects: name, description, environment count |
| `list <project>` | Environments: name, type, `protected` or `standard` |
| `list <project>/<environment>` | Secrets: key, type, version `vN`, tags |

- Sorted by name, environment, or key.
- Empty results print `No projects found.`, `No environments found.`, or `No secrets found.` and exit `0`.
- Wrong path shapes exit `2`; missing project or environment exits `1`.
- Never includes secret values.

## delete

```text
vault delete <project>/<environment>/<key>
vault rm <project>/<environment>/<key>
```

Deletes a secret and its version history in one cascade.

- Normalizes environment aliases.
- Does not prompt for confirmation.
- Writes no tombstone or sync record.
- Missing project, environment, or secret exits `1`.
- Output: `✓ Secret deleted: <path>`. No values are printed.

## project

```text
vault project create <name>
vault project list
vault project ls
vault project delete <name>
vault project rm <name>
vault pr <subcommand> ...
```

| Subcommand | Behavior |
|---|---|
| `create <name>` | Validate name, reject duplicates, create `development`, `staging`, `production`; production is `protected` and `requires_mfa`. Prints `✓ Project created: <name>`. |
| `list`, `ls` | List projects with description and environment count. Empty prints `No projects found.` and exits `0`. |
| `delete <name>`, `rm <name>` | Delete the project; cascades to environments, secrets, and versions. Missing prints `project not found: <name>` exit `1`. |

Project names begin with a letter or underscore and contain only letters, digits, dashes, and underscores, up to 256 characters. All subcommands require unlocking. No subcommand edits descriptions or adds custom environments.

## version

```text
vault version <project>/<environment>/<key>
```

Shows secret version history, newest first.

- Normalizes environment aliases.
- Each row shows `vN`, timestamp, actor, and checksum. Secret values are never printed.
- A missing operand is a usage error (exit `2`) that hints to use `vault --version` for the binary version.
- Missing project, environment, or secret exits `1`.

```sh
vault version myapp/dev/API_KEY
vault --version   # prints 0.1.2
```

## rotate

```text
vault rotate <project>/<environment>/<key> [options]
```

Stores a new value and version for an existing secret.

| Option | Behavior |
|---|---|
| `--length <N>` | Positive integer random byte count, default `32`, maximum `1024`. Without `--value`, stored as standard padded base64. |
| `--value <V>` | Explicit replacement value instead of generated bytes. |
| `--type <type>` | Optional replacement type; must be valid. |
| `--tags <list>` | Optional replacement tags; comma-separated, repeatable. |

- Requires existing project, environment, and secret.
- Keeps existing type, tags, expiry, and rotation dates when options are omitted.
- Bumps version and writes a version row.
- Prints only `✓ Secret rotated: <path> (version N)`. Never prints the value.
- Invalid length (`0`, non-integer, or above 1024) is a usage error (exit `2`).

Examples:

```sh
vault rotate myapp/development/API_KEY --length 32
vault rotate myapp/development/API_KEY --value "replacement" --type api_key
```

## import

```text
vault import <project>/<environment> <file> [options]
```

Imports plaintext secrets from an env, JSON, or YAML file into an existing project and environment.

| Option | Behavior |
|---|---|
| `--format env\|json\|yaml` | Override extension detection (`.env`, `.json`, `.yaml`, `.yml`). |
| `--overwrite` | Update existing keys, bumping version and writing a version row. |
| `--skip-errors` | Continue past invalid entries; if none import and failures occurred, exit `1`. |

- Existing keys without `--overwrite` are skipped and counted.
- Missing file, missing project, or missing environment exits `1`; unknown format/extension exits `2`.
- Env import skips blank lines, `#` comments, and lines without `=`, strips matching outer quotes, and sets type `generic` with no tags.
- Structured import expects a top-level array of objects with `key` and `value`, optional `type` (default `generic`) and `tags`. Extra fields such as `metadata` are ignored.
- Imported values are encrypted before storage. Output is a summary of created, updated, skipped, and total counts, never values.
- Actor is recorded as `import`.

See [Import & export](/docs/guides/import-export) for file shapes.

## export

```text
vault export <project>/<environment> --output <file> [options]
```

Exports all secrets in one environment to a plaintext env, JSON, or YAML file.

| Option | Behavior |
|---|---|
| `-o <file>`, `--output <file>` | Required destination path. |
| `--format env\|json\|yaml` | Override extension detection. |
| `--mask` | Replace every value with `********`. |
| `--include-meta` | Include type, tags, and metadata in JSON or YAML; rejected for env with exit `2`. |

- Requires existing project, environment, and at least one secret.
- Writes atomically and never prints values to standard output.
- Prints a summary; unmasked output warns that the file contains unencrypted secrets and tells you to protect and delete it. Masked output notes values are masked.
- Environment aliases work.

```sh
vault export myapp/development -o secrets.env
vault export myapp/development -o secrets.env --mask
vault export myapp/development -o secrets.json --include-meta --format json
```

## run

```text
vault run [--dry-run] <project>/<environment> -- <command> [args...]
```

Runs a child process with every secret in the environment injected as environment variables.

| Option | Behavior |
|---|---|
| `--dry-run` | Before `--` only. Prints secret count, command text, and variable names without values, starts nothing, exits `0`. |

- `--` is required and at least one command token must follow it. Only `--dry-run` before the first `--` is a Vault option.
- Normalizes environment aliases.
- Fails with exit `1` for missing project, environment, no secrets, decrypt failure, or start failure.
- Inherited environment variables are passed through; secret variables are appended and win on name conflicts.
- One token after `--` runs via `sh -c`; two or more tokens execute the first token directly with the rest as arguments.
- Child stdout goes to stdout and child stderr to stderr.
- Returns the child exit code, `128 + signal` on POSIX when killed by signal N, or `1` for unknown status.
- Never prints secret values itself; dry run shows names only.

See [Run a command](/docs/guides/run).

## search

```text
vault search <query> [options]
vault find <query> [options]
```

Searches secret metadata with SQLite FTS5.

| Option | Behavior |
|---|---|
| `--project <name>`, `-p <name>` | Limit to one project. |
| `--all` | Explicit all-project search. Conflicts with `--project` (exit `2`). |
| `--limit <N>` | Positive integer, default `50`. Prints `Showing N of M matches` when truncated. |

- Searches project id, environment, key, and tags; plaintext values are never indexed or returned.
- Results sort by project, environment, and key and show project, environment, key, and type.
- Empty results print `No secrets found matching: <query>` and exit `0`.
- Backend or query errors print `vault: search failed` and exit `1`.
- Invalid limit or option combination exits `2`.

## show

```text
vault show [project]
```

Prints a metadata dashboard for all projects or one named project.

Rows: Projects, Environments, Secrets, Expiring within 7 days, Needs rotation, Updated in last 24h. Counts come from metadata and the current clock; no values are read or printed.

- Missing project exits `1`.
- Empty vault prints zero counts and exits `0`.
- Extra operands exit `2`.

## diff

```text
vault diff <project>/<environment> <environment>
vault diff <project>/<env1> <project>/<env2>
```

Compares secret metadata checksums between two environments in the same project.

- Normalizes both environment aliases.
- Markers: `=` identical, `~` changed, `-` only left, `+` only right.
- Sorted by key.
- Never decrypts values.
- Selected project/env must exist (exit `1`); bad path shapes, mismatched projects in the two-part form, or wrong operand counts exit `2`.

## backup

```text
vault backup [-o <file|directory>] [--output <file|directory>]
```

Writes a consistent encrypted SQLite snapshot.

- Requires an initialized vault; does not prompt for a password.
- Runs `PRAGMA wal_checkpoint(TRUNCATE)`, reads the primary file, and writes atomically.
- `-o` / `--output` expands `~`. A value ending in `/` or `\` or pointing at an existing directory receives a generated `vault-backup-YYYYMMDD-HHMMSS.db` filename. Otherwise it is used as the file path.
- Without `-o`, uses `storage.backup.path` from config (default `~/.local/share/vault/vault.backup.db`).
- Prints `✓ Backup written to <path>`.
- Backup failure or uninitialized vault exits `1`.

See [Backup & restore](/docs/guides/backup-and-restore).

## restore

```text
vault restore <file> --force
```

Restores the primary database from a backup file.

| Option | Behavior |
|---|---|
| `--force` | Required. Without it, refuses and exits `1` without changes. |

- Expands `~` in `<file>`.
- Validates the file has a SQLite header and contains `vault_metadata`; missing or invalid backups exit `1`.
- If the primary exists, saves it atomically to `<primary>.pre-restore` before atomically replacing the primary with the backup.
- Does not prompt for a password; the next command uses the restored vault's master password.
- Prints `✓ Restored vault from <path>`.
- Extra operands or unknown options exit `2`.

## completion

```text
vault completion <shell>
```

Prints a static completion script for `bash`, `zsh`, `fish`, or `powershell` to standard output and exits `0`. The scripts complete Vault command names.

- Missing or unsupported shell exits `2` with an error on standard error.
- Completion output is plain text with no ANSI codes.
- When `completion` is the first argument, no config is loaded and no vault is opened.

Examples:

```sh
vault completion bash
vault completion zsh
vault completion fish
vault completion powershell
```

## help

```text
vault help
```

Prints the top-level help screen to standard output and exits `0`. `vault help` does not load config or open a vault, and extra arguments after `help` are ignored.

## Masking and output rules

| Command or mode | Values shown? |
|---|---|
| `get` | Masked `********** (use --show to reveal)` |
| `get --json` | Masked `**********` |
| `get --show` | Value shown, sanitized for terminal safety |
| `get --show --json` | Real value in JSON |
| `list`, `search`, `show`, `diff`, `version` | Never; metadata only |
| `set`, `delete`, `rotate` | Never; status and metadata only |
| `run --dry-run` | Names only, never values |
| `run` | Values only in the child environment, not Vault output |
| `export` | Plaintext unless `--mask`; file never printed to stdout |
| `backup`, `restore` | Never print values |

Machine output and completion never include ANSI escape codes. When color is disabled, no Vault output contains ESC bytes.
