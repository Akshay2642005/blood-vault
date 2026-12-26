---
title: "Projects & secrets"
description: "Work with Vault projects, environments, secret types, tags, expiry and rotation metadata, FTS5 search, version history, diffs, rotation, and deletion."
---

This guide covers day-to-day management of projects and secrets. For every flag see the [Command reference](/docs/reference/commands).

## Projects and environments

A project groups secrets by environment. A secret address is always:

```text
<project>/<environment>/<key>
```

Every new project receives three environments:

| Name | Alias | Stored flags |
|---|---|---|
| `development` | `dev` | standard |
| `staging` | `stage` | standard |
| `production` | `prod` | `protected = true`, `requires_mfa = true` |

Aliases are normalized in all commands, so `myapp/dev/KEY`, `myapp/development/KEY`, and `myapp/development/KEY` address the same secret.

:::note
The `protected` and `requires_mfa` values are recorded in the `environments` table and displayed in `vault list <project>`. In this release they are metadata; the CLI does not block writes to production or prompt for MFA.
:::

### Project commands

```sh
vault project create myapp
vault project list
vault pr ls
vault project delete myapp
vault pr rm myapp
```

- Names are validated: non-empty, at most 256 characters, begin with a letter or underscore, and otherwise use letters, digits, dashes, and underscores.
- Duplicate names fail with exit `1`.
- Creating a project adds the three default environments.
- Deleting a project removes its environments, secrets, and version rows by cascade, with no confirmation prompt.
- `set` creates a missing project automatically but still requires the environment to exist. Since no CLI command adds custom environments, `set` on a brand-new project works with `development`, `staging`, or `production` (or their aliases).

### Listing

```sh
vault list
vault ls myapp
vault list myapp/development
vault list myapp/prod
```

| Form | Output |
|---|---|
| `list` | Projects with description and environment count |
| `list <project>` | Environments with type and `protected` or `standard` marker |
| `list <project>/<env>` | Secret keys with type, version (`vN`), and tags |

Rows sort by key or name. Empty results print a short message and exit `0`. Wrong path shapes exit `2`; missing projects or environments exit `1`.

## Secret types and validation

`vault set --type` accepts:

`generic` (default), `api_key`, `password`, `ssh_key`, `oauth_token`, `certificate`, `database_url`

Invalid types are usage errors (exit `2`). Secret keys:

- Non-empty and at most 256 characters
- Cannot contain `=`, line feeds, carriage returns, or tabs

Values must not be empty and are limited to 1 MB. Tags are comma-separated values; `--tags` may be repeated and empty items are dropped.

## Creating and updating secrets

```sh
vault set myapp/development/API_KEY sk_live_example --type api_key --tags backend,api
vault set myapp/development/API_KEY   # prompts for the value without echo
```

- If the value argument is omitted, Vault prompts with `Enter secret value:` and no echo.
- New secrets start at version `1` and get a matching row in `secret_versions`.
- Updating an existing key encrypts the new value, increments the version, and inserts a version row.
- `set` prints only `Secret created` or `Secret updated` with the path, never the value.

### Expiry and rotation dates

```sh
vault set myapp/production/STRIPE_KEY sk_live_example \
  --type api_key \
  --expires-in 90d \
  --rotate-after 30d
```

The duration parser accepts a positive integer followed by one of `d`, `h`, `m`, or `s`, such as `24h`, `7d`, or `15m`. Vault stores RFC 3339 timestamps computed from the current clock.

:::caution
On update, `set` defaults `--type` to `generic` and `--tags` to empty, so include those flags again to keep metadata. If `expires_at` or `rotate_at` is already set on a secret, updates keep the existing timestamp.
:::

## Reading secrets

```sh
vault get myapp/development/API_KEY
vault get myapp/development/API_KEY --show
vault get myapp/development/API_KEY --json
vault get myapp/development/API_KEY --json --show
```

Human output includes key, type, version, created and updated timestamps, optional tags, and the value. Without `--show`, the value is the fixed mask `********** (use --show to reveal)`.

`--json` returns one JSON object:

```json
{"key":"API_KEY","value":"**********","type":"api_key","version":1}
```

The value stays masked unless `--show` is also present. JSON strings are escaped for quotes, backslashes, and control characters. Human output is sanitized so control bytes cannot inject terminal escapes.

:::tip
Use `vault run <project>/<env> -- <command>` to give a program access to secrets without printing them to your terminal or shell history. See [Run a command](/docs/guides/run).
:::

## Version history and rotation

```sh
vault version myapp/dev/API_KEY
vault rotate myapp/dev/API_KEY
vault rotate myapp/dev/API_KEY --length 64
vault rotate myapp/dev/API_KEY --value "replacement-value" --tags backend,api --type api_key
```

- `version` lists versions newest first: version number, timestamp, actor, and metadata checksum. It never displays secret values.
- `rotate` without `--value` generates `--length` random bytes (default 32, maximum 1024) and stores standard padded base64.
- `--value` supplies an explicit replacement instead of generating one.
- `--type` and `--tags` optionally replace metadata; omitted values keep the current metadata.
- Each rotation bumps the version and writes a version row. Output reports only the new version number.

To see a rotated value later, use `vault get <path> --show` or inject it with `vault run`.

## Searching metadata

```sh
vault search API_KEY
vault search billing --project myapp
vault find billing --all --limit 20
```

Search queries the `secrets_fts` FTS5 index, which indexes project id, environment, key, and tags; plaintext values are never indexed. Results show project, environment, key, and type, sorted by project, environment, and key. Search never decrypts values.

| Option | Behavior |
|---|---|
| `--project <name>`, `-p <name>` | Limit results to one project |
| `--all` | Explicit all-project search; conflicts with `--project` (exit `2`) |
| `--limit <N>` | Positive integer, default `50`; prints a `Showing N of M matches` note when truncated |

No matches prints a short message and exits `0`. A backend or FTS syntax error prints `vault: ...` to standard error and exits `1`.

## Dashboard and diffs

```sh
vault show
vault show myapp
vault diff myapp/development myapp/production
vault diff myapp/dev prod
```

`show` counts projects, environments, secrets, secrets expiring within 7 days, secrets due for rotation, and secrets updated in the last 24 hours, using metadata only.

`diff` compares checksums between two environments of the same project:

- `=` identical checksum
- `~` changed checksum
- `-` key only in the left environment
- `+` key only in the right environment

Rows are ordered by key. Diff is metadata-only and never decrypts values.

## Deleting

```sh
vault delete myapp/development/API_KEY
vault rm myapp/development/API_KEY
vault project delete myapp
```

Secret deletion removes the secret and its version rows. No tombstone or sync row is written. Neither secret nor project deletion prompts for confirmation, and missing targets exit `1`.
