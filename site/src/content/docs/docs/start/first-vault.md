---
title: "Your first vault"
description: "Take the first step-by-step path through init, projects, environments, secrets, metadata, search, diffs, and safe deletion in a new Vault database now."
---

This page walks through a complete first vault: creating it, organizing secrets, inspecting history, and cleaning up. For the raw option list see the [Command reference](/docs/reference/commands).

## Create the vault

```sh
vault init
```

Vault prompts for a new master password and confirmation with echo disabled. Password rules:

- At least 8 characters
- At least one uppercase letter
- At least one lowercase letter
- At least one digit
- At least one special character

A password mismatch or weak password fails with a runtime error and no vault is written. On success Vault creates schema version 1 at the configured primary path (default `~/.local/share/vault/vault.db`) and, on macOS, caches the master and session keys in the login Keychain.

:::caution
There is no password recovery command. If you lose the master password, encrypted values in that vault and its backups cannot be decrypted.
:::

## Understand projects and environments

A secret path has three parts:

```text
<project>/<environment>/<key>
```

Every new project starts with three environments:

| Environment | Alias | Notes |
|---|---|---|
| `development` | `dev` | Standard environment |
| `staging` | `stage` | Standard environment |
| `production` | `prod` | Marked `protected` and `requires_mfa` in the schema |

Create a project explicitly or let `set` create it on first use:

```sh
vault project create myapp
vault project list
vault list myapp
```

Project names must start with a letter or underscore, contain only letters, digits, dashes, and underscores, and be at most 256 characters. Names are unique. Environment aliases are lowercase and are normalized by every command, including `delete` and `version`.

This release has no CLI command to add custom environments or edit project descriptions. Existing databases from Go Vault may already contain custom environments, and those still work when addressed by name.

## Store secrets

```sh
vault set myapp/development/API_KEY sk_live_example --type api_key --tags backend,api
vault set myapp/dev/DB_PASSWORD --type password
```

When the value is omitted, Vault prompts for it without echo. Passing the value as an argument is convenient for examples but places it in shell history; prefer the prompt or `vault run` for real secrets.

Supported `--type` values (default `generic`):

`generic`, `api_key`, `password`, `ssh_key`, `oauth_token`, `certificate`, `database_url`

Secret keys must be non-empty, at most 256 characters, and cannot contain `=`, newlines, tabs, or carriage returns. Values must not be empty and are limited to 1 MB.

### Tags, expiry, and rotation dates

`--tags` accepts comma-separated values and can be repeated:

```sh
vault set myapp/production/STRIPE_KEY sk_live_example \
  --type api_key \
  --tags payments,production \
  --tags billing \
  --expires-in 90d \
  --rotate-after 30d
```

Duration options use a positive integer followed by `d` (days), `h` (hours), `m` (minutes), or `s` (seconds), such as `24h` or `7d`. Vault converts them to UTC timestamps when the secret is written.

:::note
Updating an existing secret with `set` bumps its version and writes a new version row. Because `--type` defaults to `generic` and `--tags` defaults to empty, pass them again on update if you want to keep metadata. Existing `expires_at` and `rotate_at` values are preserved once set.
:::

## Read secrets safely

```sh
vault get myapp/development/API_KEY
vault get myapp/development/API_KEY --show
vault get myapp/development/API_KEY --json
vault get myapp/development/API_KEY --json --show
```

Default human output shows key, type, version, timestamps, tags, and the mask:

```text
Value: ********** (use --show to reveal)
```

`--json` outputs one object with stable fields and masks the value unless `--show` is also passed:

```json
{"key":"API_KEY","value":"**********","type":"api_key","version":1}
```

Use `--show` with `--json` to include the real value. String fields are escaped, so quotes and newlines in values stay valid JSON.

## Inspect metadata

### List

```sh
vault list
vault list myapp
vault list myapp/development
```

- No operand lists projects with environment counts.
- One project operand lists environments with type and protected status.
- `<project>/<environment>` lists secret keys with type, version, and tags.

Results are ordered by name, environment, or key. Empty results print a short message and exit `0`. No secret values are shown.

### Search

```sh
vault search API_KEY
vault search billing --project myapp --limit 10
vault find payments
```

Search uses SQLite FTS5 over key, tags, project, and environment metadata and never decrypts values. `--project` (or `-p`) filters to one project, `--all` is accepted as the explicit all-project form, and `--limit` defaults to 50. `--all` and `--project` cannot be combined. Results sort by project, environment, and key.

### Dashboard

```sh
vault show
vault show myapp
```

The dashboard reports metadata counts from the current clock:

| Row | Meaning |
|---|---|
| Projects | Projects in scope |
| Environments | Environments across those projects |
| Secrets | Secret rows across those environments |
| Expiring within 7 days | Secrets whose `expires_at` is between now and seven days ahead |
| Needs rotation | Secrets whose `rotate_at` is due or in the past |
| Updated in last 24h | Secrets updated within the previous 24 hours |

Values are never read for the dashboard.

### Diff environments

```sh
vault diff myapp/development myapp/production
vault diff myapp/dev prod
```

Both forms are accepted: a full `project/environment` plus an environment, or two full paths. Both environments must belong to the same project. Markers are:

| Marker | Meaning |
|---|---|
| `=` | Same key, identical checksum |
| `~` | Same key, different checksum |
| `-` | Only in the left environment |
| `+` | Only in the right environment |

Diff compares metadata checksums only and never prints values.

## Update, rotate, and view history

```sh
vault set myapp/development/API_KEY sk_new_value --type api_key --tags backend,api
vault rotate myapp/development/API_KEY --length 32
vault rotate myapp/development/API_KEY --value "explicit-new-value"
vault version myapp/dev/API_KEY
```

- `set` on an existing key encrypts the new value, increments the version, and inserts a version row.
- `rotate` generates standard padded base64 from `--length` random bytes (default 32, maximum 1024), or uses `--value`. It keeps existing type, tags, expiry, and rotation dates unless `--type` or `--tags` are supplied. It prints only the new version number.
- `version` lists version rows newest first with `vN`, timestamp, actor, and checksum. It never prints secret values. The binary version is `vault --version`, not `vault version`.

On an update or rotation, `created_by` stays as the original creator while `updated_by` records the current actor. The actor comes from `USER`, then `USERNAME`, then `local`, and imports use `import`.

## Delete secrets and projects

```sh
vault delete myapp/development/API_KEY
vault rm myapp/development/API_KEY
vault project delete myapp
vault pr rm myapp
```

`delete` removes the secret and its version rows through the foreign-key cascade. It does not prompt and writes no sync tombstone. Missing projects, environments, or secrets return exit `1`.

`project delete` removes the project and cascades to its environments, secrets, and versions. Make a [backup](/docs/guides/backup-and-restore) before destructive changes.
