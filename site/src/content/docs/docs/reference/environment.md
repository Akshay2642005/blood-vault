---
title: "Environment & exit codes"
description: "Reference for Vault runtime environment variables, install-script variables, color and prompt behavior, exit codes, and child status mapping for vault run."
---

This page lists environment variables Vault reads, installer variables, output behavior, and exit code rules for version 0.1.2.

## Runtime environment variables

| Variable | Used by | Effect |
|---|---|---|
| `HOME` | Config, paths | Default config path, tilde expansion, migrations fallback. Falls back to `USERPROFILE` for home lookup when unset. |
| `USER`, `USERNAME` | Actor metadata | Recorded as `created_by`, `updated_by`, and `owner` for writes. Falls back to `local` when both are unset. Imports use `import`. |
| `NO_COLOR` | Terminal UI | When present, disables automatic color output. Explicit `--color always` still turns color on unless `--no-color` is passed. |
| `VAULT_MIGRATIONS_DIR` | Startup | Overrides the migrations directory. Highest priority in migration lookup. |
| `VAULT_NO_KEYCHAIN` | Auth / Keychain | Any non-empty value other than `0` skips legacy Keychain cleanup. Commands already prompt for the master password on a terminal. |
| `VAULT_KEYCHAIN_HELPER` | Auth / Keychain | Override the signed Keychain helper path for local tests. |
| `VAULT_NO_TOUCH_ID` | Auth / Keychain | Accepted for compatibility. |

Vault reads `USER` or `USERNAME` only for actor metadata; it never reads passwords from environment variables or standard input.

### Child environment in `vault run`

`vault run` starts from the current process environment, passes it to the child, and appends every secret in the selected environment as `KEY=VALUE`. If a secret key matches an inherited variable name, the secret value wins for the child.

## Installer variables

These are read by `install.sh`, not by the `vault` binary:

| Variable | Effect |
|---|---|
| `VAULT_VERSION` | Release version to install, without leading `v`. |
| `VAULT_INSTALL_DIR` | Directory for the `vault` binary. Default `~/.local/bin`. |
| `VAULT_SHARE_DIR` | Root whose `migrations/` subdirectory is replaced. Default `${XDG_DATA_HOME:-$HOME/.local/share}/vault`. |
| `VAULT_DOWNLOAD_BASE` | Release asset base URL. Default `https://github.com/Akshay2642005/vault/releases/download/v<version>`. |
| `VAULT_LOCAL_TARBALL` | Use a local archive and skip download/checksum verification. |
| `VAULT_REPO` | GitHub `owner/repo` for latest-release lookup and default download URL. |
| `XDG_DATA_HOME` | Changes the default `VAULT_SHARE_DIR` parent. |

See [Installation](/docs/start/installation) for installer flags and behavior.

## Color and terminal output

Color is controlled by:

1. `--no-color`: always disables color.
2. `--color auto|always|never`: `always` forces color, `never` disables it, `auto` enables only on a terminal.
3. `NO_COLOR`: when present and no explicit `always` is set, disables color.
4. Automatic mode: color only when standard output is a terminal.

When color is off, Vault output contains no ESC bytes. Machine formats, completion scripts, and `get --json` never contain ANSI codes in any mode.

Every user-controlled field rendered to the terminal is sanitized: ESC becomes `␛`, line feeds, carriage returns, and tabs become spaces in single-line fields, and other C0/C1 control bytes are removed.

## Password and prompt behavior

- Master passwords and new secret values are read through the terminal with echo disabled.
- If a vault is locked and standard input is not a terminal, Vault fails with `vault: vault is locked; run \`vault unlock\`` and exit `1` instead of reading a password from a pipe.
- Initialize prompts twice and requires: at least 8 characters, an uppercase letter, a lowercase letter, a digit, and a special character.
- Touch ID is used by `vault unlock` when the vault is enrolled; the master password always remains the fallback.
- No prompt or error ever echoes or prints a password, derived key, or secret value.

## Exit codes

| Code | Meaning | Examples |
|---|---|---|
| `0` | Success or control output | Help, `--version`, completion, empty list or search, successful dry run, successful commands |
| `1` | Runtime or lookup failure | Explicit config missing, invalid YAML, non-SQLite config, database open or schema error, migration failure, wrong password, locked vault without TTY, missing project, environment, or secret, file I/O error, import failure, backup or restore failure, failed child start |
| `2` | Usage error | No arguments, unknown command, unknown option, missing option value, bad option value, invalid boolean or color mode, wrong operand count, bad path shape, conflicting options, unknown format, unsupported or missing completion shell |
| Child status | `vault run` only | Exact child exit status; POSIX signal N maps to `128 + N`; unknown status or start failure maps to `1` |

`vault run` exceptions to Vault error codes:

- A child that exits with status `2` makes `vault run` exit `2`; Vault does not rewrite it.
- A child killed by signal N exits `128 + N` on POSIX.

All error messages go to standard error with the prefix `vault: `. Help output and normal command output go to standard output. Running `vault` with no arguments prints the help screen to standard error and exits `2`.

## Examples

Check a command's exit status in a script:

```sh
if vault get myapp/development/API_KEY >/dev/null 2>&1; then
  echo "secret exists"
else
  status=$?
  case "$status" in
    1) echo "missing or runtime error" ;;
    2) echo "usage error" ;;
  esac
fi
```

Propagate a child's exact status:

```sh
vault run myapp/development -- sh -c 'exit 7'
echo "$?"   # 7
```

Run without color in CI:

```sh
NO_COLOR=1 vault --config /path/to/config.yaml get myapp/development/API_KEY --json --show
```
