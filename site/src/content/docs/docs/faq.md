---
title: "FAQ"
description: "Answers to common Vault questions about local storage, recovery, masking, Keychain sessions, run command injection, custom environments, and pre-alpha status."
---

## Is Vault production-ready?

No. Vault 0.1.2 is pre-alpha. The Blood toolchain and its official crypto and SQLite libraries are pre-alpha and unaudited. Use Vault as a local developer tool, not as a production security boundary. Vault has not been audited.

## Does Vault sync, use Postgres, or talk to a server?

No. Vault stores everything in one local SQLite file. No workspace package requests `.Net`, and there is no sync command, remote backend, telemetry, or cloud backup. Go-era sync and Postgres config keys are ignored, and legacy sync tables in old databases are left untouched. Vault stays a local developer tool with no network sync until an AWS-LC release and a stable Blood release both exist. The repository is MIT licensed, so you may fork it and build a cloud side for an internal network at your own risk; that fork is not supported or endorsed by this project.

## Where is my vault stored?

Default locations:

| Item | Default path |
|---|---|
| Config | `~/.config/vault/config.yaml` |
| Primary database | `~/.local/share/vault/vault.db` |
| Default backup file | `~/.local/share/vault/vault.backup.db` |

Override with [configuration](/docs/reference/configuration) or `--config <file>`.

## I forgot my master password. Can I recover it?

No. Vault never stores the master password and derives the encryption key from it with Argon2id. There is no recovery key, backdoor, or admin reset. Backups use the same encryption, so you need the master password that belonged to the vault when the backup was made. Store your master password in a trusted password manager.

## Can I change my master password?

There is no master-password change command in this release. Changing it would require decrypting and re-encrypting data or adding a new rotation feature; Vault 0.1.2 does not implement either.

## Why does `vault version` not print a version number?

`vault version` is the secret history command: `vault version <project>/<env>/<key>`. For the binary version run `vault --version` or `vault -V`.

## Why is my secret masked in JSON output?

Safe defaults. `vault get <path> --json` masks the value as `**********` unless you also pass `--show`:

```sh
vault get myapp/development/API_KEY --json --show
```

The same mask applies to unmasked human `get` output, which shows `********** (use --show to reveal)`.

## How do I use secrets in a script?

Use `vault run`:

```sh
vault run myapp/development -- sh -c 'deploy-tool --token "$API_KEY"'
```

It injects every secret from that environment as environment variables, overrides inherited variables with the same name, and returns the child's exit status. Preview with `--dry-run` to see variable names without values. Avoid `vault get --show` in scripts; it prints secrets to output and shell history.

## How do I update a secret's tags or type?

Re-run `vault set` with `--type` and `--tags`:

```sh
vault set myapp/development/API_KEY --type api_key --tags backend,api
```

On update, `set` defaults to type `generic` and no tags when flags are omitted. `vault rotate` preserves existing type, tags, expiry, and rotation dates unless you pass replacements.

## How do I add a custom environment?

There is no CLI command in this release to create environments beyond the three defaults (`development`, `staging`, `production`). Existing Go Vault databases that already contain custom environments keep working; address them by name in `project/environment/key` paths.

## What do the `protected` and `requires_mfa` flags do?

The `production` environment is created with `protected = true` and `requires_mfa = true`, and `vault list <project>` shows `protected` or `standard`. In this release those are stored metadata; commands do not enforce MFA or block production writes.

## How do I rotate a secret without looking at it?

```sh
vault rotate myapp/development/API_KEY --length 32
```

Vault generates random bytes, stores them as standard padded base64, bumps the version, and prints only the version number. Reveal the new value later with `get --show` or use it through `vault run`.

## Why does `vault run` require `--`?

Everything after `--` belongs to the child command, so Vault never parses child flags. A `--dry-run` after `--` is passed to the child, not treated as a Vault option. Without `--` the command is a usage error.

## How does `vault unlock` work, and why did it stop prompting for my password?

On macOS, a signed helper can cache a short lived session key in the login Keychain for a bounded TTL and Touch ID can unlock an enrolled vault. The master password is always the fallback and is never cached. Use `vault unlock --ttl 30m`, `vault lock`, and `vault lock --forget`. Linux prompts for the master password on every command.

## Does Vault work on Windows or Intel Macs?

Prebuilt releases cover `linux-x86_64` and `darwin-arm64` only. `install.sh` rejects `darwin-x86_64` because no prebuilt Blood toolchain is available for Intel Macs; build from source there. Windows is not covered by the installer or release archives.

## Why can't a locked vault prompt for a password in CI?

Prompts require a terminal and never read passwords from standard input. On macOS with the signed helper, run `vault unlock --ttl 1h` once to create a session for later commands. Otherwise run each command with a terminal allocated and enter the master password when prompted.

## Is a backup encrypted? Is an export encrypted?

- `vault backup` writes an encrypted copy of the SQLite database. It does not need the master password to create, but reading it needs that vault's master password.
- Plain `vault export` writes a plaintext file and prints a warning. Use `--mask` to replace values with `********`. Exports are not backups: they cover one environment and cannot restore the vault schema or history.

## Why did `vault restore` refuse my backup?

Restore requires `--force`:

```sh
vault restore backup.db --force
```

It also refuses files that are missing, do not start with the SQLite header, or do not contain `vault_metadata`. Use a backup created by `vault backup` or a Go-era Vault database copy, and keep the `.pre-restore` file until you confirm the restore worked.

## What does `rm` delete?

At the top level, `vault rm <project>/<env>/<key>` is an alias for `vault delete` and deletes one secret. `vault project rm <name>` and `vault pr rm <name>` delete an entire project and cascade to its environments, secrets, and versions. Neither prompts for confirmation.

## Where do migrations come from when I run the binary?

Vault checks `VAULT_MIGRATIONS_DIR`, then `./migrations/0001_schema.sql`, then `$HOME/.local/share/vault/migrations/0001_schema.sql`, then falls back to `./migrations`. The installer places migrations in `~/.local/share/vault/migrations`. Set `VAULT_MIGRATIONS_DIR` if you move the binary or migrations.

## Why are there sync tables in my database?

Schema version 1 keeps legacy `secret_tombstones` and `sync_runs` tables and sync columns for compatibility with Go Vault files. Blood never reads or writes them. They remain so existing databases and tools keep their expected schema shape.
