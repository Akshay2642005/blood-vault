---
title: "Run a command"
description: "Use vault run to inject environment secrets into a child process, preview with dry run, understand command execution, and read child exit codes safely."
---

`vault run` loads every secret in one environment, adds them to a child process environment, runs a command, and returns the child's exit status. It is the intended way to give scripts and tools secrets without writing them to disk or printing them in a shell.

## Syntax

```sh
vault run [--dry-run] <project>/<environment> -- <command> [args...]
```

- The `--` separator is required.
- The path must have exactly two parts: `<project>/<environment>`. Environment aliases are normalized.
- Only tokens before `--` are parsed by Vault. A `--dry-run` after `--` belongs to the child command.
- At least one command token must follow `--`.

```sh
vault run myapp/development -- sh -c 'echo "$API_KEY"'
vault run myapp/dev -- python3 app.py
vault run myapp/prod -- deploy-tool --check
```

## Dry run

```sh
vault run myapp/development --dry-run -- sh -c 'echo hello'
```

A dry run unlocks the vault, decrypts secrets to list their names, and prints:

- How many secrets would be injected
- The command text
- The environment variable names

It never prints values, never starts the child, and exits `0`.

If the environment has no secrets, `vault run` fails with exit `1` both with and without `--dry-run`.

## What the child receives

Vault starts from the current process environment and appends each secret as `KEY=VALUE`. When a secret has the same name as an inherited variable, the secret value is used for the child.

```sh
# Suppose development has API_KEY and DB_PASSWORD.
vault run myapp/development -- env | grep -E '^(API_KEY|DB_PASSWORD)='
```

Secrets are only passed in the child environment. Vault does not print them, and dry run shows names only.

:::caution
Any process the child spawns can see its environment, and on most systems a process running as the same user can inspect process environments. Only run commands you trust, and keep the environment scope small.
:::

## How the command is executed

| Tokens after `--` | Execution |
|---|---|
| One token | Passed to `sh -c` as a shell command string |
| Two or more tokens | First token is executed directly as the program with the remaining tokens as arguments; no shell parsing |

Examples:

```sh
# One token: shell string.
vault run myapp/dev -- 'echo "$API_KEY"'

# Three tokens: executes "sh" directly with -c and the script argument.
vault run myapp/dev -- sh -c 'echo "$API_KEY"'

# Two tokens: executes "printenv" directly with API_KEY argument.
vault run myapp/dev -- printenv API_KEY
```

Child standard output is written to Vault's standard output and child standard error to Vault's standard error.

## Exit codes

`vault run` returns the child status rather than flattening it:

| Child outcome | `vault run` exit code |
|---|---|
| Normal exit with code N | N |
| Killed by signal N (POSIX) | `128 + N` |
| Unknown status | `1` |
| Failed to start command | `1` |

Vault's own validation or setup failures also exit `1` (missing project, environment, secrets, or a decrypt failure) or `2` (usage errors such as a missing `--` or bad path shape).

Note that a child exiting with status `2` makes `vault run` exit with `2` as well; scripts should distinguish an intended child status from Vault usage errors by their context.

## Examples

Preview without leaking:

```sh
vault run myapp/development --dry-run -- ./scripts/migrate.sh --check
```

Run a Node or Python tool with secrets in the environment:

```sh
vault run myapp/development -- node server.js
vault run myapp/staging -- python manage.py check
```

Check one secret without printing all of them:

```sh
vault run myapp/development -- printenv API_KEY
```

If the environment is locked and no terminal is available to prompt for the master password, unlock first (for example with `vault unlock`) or keep a Keychain session active. See [Unlock, lock & Keychain](/docs/guides/unlock-and-keychain).

## Security checklist

1. Use `--dry-run` first to confirm which variables will be injected.
2. Do not run commands that echo the environment into logs or CI output.
3. Prefer direct executables (`-- /path/to/tool args`) over shell strings where possible.
4. Use `vault lock` or `vault lock --forget` when finished on a shared machine.
5. Remember that environment variables are not encrypted while the child is running.
