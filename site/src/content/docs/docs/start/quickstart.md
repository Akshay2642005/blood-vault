---
title: "Quick start"
description: "Initialize a vault, create a project, store and inspect secrets, rotate values, and try run, export, and backup in one short terminal walkthrough here."
---

This walkthrough creates a fresh vault and exercises the main commands. Commands below assume the default config at `~/.config/vault/config.yaml` and default vault path `~/.local/share/vault/vault.db`.

## 1. Initialize a vault

```sh
vault init
```

Vault asks for a master password twice without echoing input. The password must be at least 8 characters and contain an uppercase letter, a lowercase letter, a digit, and a special character. On success Vault creates the schema version 1 database and prints `Vault initialized successfully`.

:::note
`vault init` refuses to run when a vault is already initialized. The master password is never stored; losing it means losing access to encrypted values.
:::

## 2. Create a project

```sh
vault project create myapp
```

Every new project gets three environments: `development`, `staging`, and `production`. Production is recorded with `protected` and `requires_mfa` flags in the schema.

Environment aliases resolve to canonical names everywhere: `dev` becomes `development`, `stage` becomes `staging`, and `prod` becomes `production`.

## 3. Store a secret

```sh
vault set myapp/development/API_KEY sk_live_example --type api_key --tags backend,api
```

`set` encrypts the value and records version 1. The command prints metadata only:

```text
✓ Secret created: myapp/development/API_KEY
```

`set` also auto-creates the project when it does not exist. The environment must already exist, so `development`, `staging`, and `production` exist automatically while custom environment names are not created by this command.

To avoid putting a secret in shell history, omit the value and enter it at the hidden prompt:

```sh
vault set myapp/development/DATABASE_URL --type database_url
```

## 4. Read and inspect

```sh
vault get myapp/development/API_KEY
vault get myapp/development/API_KEY --show
vault list myapp/development
vault version myapp/dev/API_KEY
```

- `get` masks the value as `**********` unless `--show` is passed.
- `list` shows key, type, version, and tags without values.
- `version` shows the secret's version history, never values.

Machine-readable output is masked by default too:

```sh
vault get myapp/development/API_KEY --json
vault get myapp/development/API_KEY --json --show
```

## 5. Rotate, search, and review

```sh
vault rotate myapp/development/API_KEY --length 32
vault search API_KEY
vault show myapp
vault diff myapp/development myapp/staging
```

`rotate` generates 32 random bytes, encodes them as standard padded base64, stores version 2, and prints only the new version number. `search` uses SQLite FTS5 over metadata and never returns values. `show` renders a dashboard of counts and upcoming expiry and rotation work. `diff` compares checksum metadata between two environments using `=`, `~`, `+`, and `-`.

## 6. Use secrets in a process

Preview what would be injected without revealing values:

```sh
vault run myapp/development --dry-run -- sh -c 'echo hello'
```

Run a command with secrets in its environment:

```sh
vault run myapp/development -- sh -c 'echo "$API_KEY"'
```

The `--` separator is required. Only tokens before `--` belong to Vault, so `--dry-run` after `--` is passed to the child command.

## 7. Export and back up

```sh
vault export myapp/development -o secrets.env --mask
vault backup -o backup.db
```

Export files are plaintext unless `--mask` is used, and unmasked exports print a warning. Backups are encrypted SQLite snapshots and do not need the master password to create.

Restore is explicit and requires `--force`:

```sh
vault restore backup.db --force
```

## Command aliases

| Alias | Command |
|---|---|
| `ls` | `list` |
| `pr` | `project` |
| `rm` | `delete` (and `project rm` inside `project`) |
| `find` | `search` |

## Where to go next

- [Your first vault](/docs/start/first-vault) explains projects, environments, and secret metadata in depth.
- [Import & export](/docs/guides/import-export) covers file formats.
- [Run a command](/docs/guides/run) covers child process behavior.
- [Unlock, lock & Keychain](/docs/guides/unlock-and-keychain) explains why session caching is disabled.
- [Command reference](/docs/reference/commands) documents every option.
