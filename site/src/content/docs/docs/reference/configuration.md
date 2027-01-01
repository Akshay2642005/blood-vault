---
title: "Configuration"
description: "Configure Vault with YAML at ~/.config/vault/config.yaml or --config, and learn the supported storage keys, legacy flat overrides, defaults, errors, and paths."
---

Vault reads one YAML configuration file. If no file is present at the default path, built-in defaults are used.

## Config file location

| Source | Path |
|---|---|
| Default | `$HOME/.config/vault/config.yaml` |
| Explicit | `--config <file>` or `--config=<file>` |

`--config` is accepted before or after the command name and before `--`. If the default file does not exist, defaults apply quietly. If an explicit file does not exist, or either file is invalid YAML, Vault prints `vault: failed to load configuration` and exits `1`.

Paths beginning with `~` or `~/` are expanded using `HOME` (or `USERPROFILE` when `HOME` is unset).

## Default configuration

```yaml
storage:
  primary:
    type: sqlite
    path: ~/.local/share/vault/vault.db
  backup:
    type: sqlite
    path: ~/.local/share/vault/vault.backup.db
```

| Setting | Default | Purpose |
|---|---|---|
| `storage.primary.type` | `sqlite` | Primary storage backend. Only `sqlite` is accepted. |
| `storage.primary.path` | `~/.local/share/vault/vault.db` | Primary SQLite vault file. |
| `storage.backup.type` | `sqlite` | Backup storage type. Only `sqlite` or empty is accepted. |
| `storage.backup.path` | `~/.local/share/vault/vault.backup.db` | Default backup destination used by `vault backup` without `-o`. |

## Supported shapes

### Nested primary and backup sections

```yaml
storage:
  primary:
    type: sqlite
    path: ~/.local/share/vault/vault.db
  backup:
    type: sqlite
    path: ~/.local/share/vault/vault.backup.db
```

### Nested `local` style

Vault also accepts Go-era nested `local` sections under primary or backup:

```yaml
storage:
  primary:
    local:
      type: sqlite
      path: /var/lib/vault/vault.db
```

A direct `path` under the section overrides the `local.path` value.

### Legacy flat storage keys

Old Go Vault configurations used flat `storage.type` and `storage.path` keys. They are still read and override the primary type and path:

```yaml
storage:
  type: sqlite
  path: /data/vault.db
  primary:
    type: sqlite
    path: /other/path.db
```

With both present, the legacy flat path wins, resolving the primary file to `/data/vault.db`. This lets existing config files keep working unchanged.

### Ignored keys

Unknown keys are ignored, including Go-era sync and Postgres settings such as `storage.sync.*` and `storage.postgres.*`. Only SQLite storage is supported, and there is no network capability in any package.

:::caution
Setting `storage.primary.type` or `storage.type` to anything other than `sqlite`, or setting `storage.backup.type` to a non-empty value other than `sqlite` (for example `none` or `postgres`), fails with `vault: only local SQLite storage is supported` and exit `1`.
:::

## Using a custom config

Example with a separate work vault and backup path:

```yaml
storage:
  primary:
    type: sqlite
    path: ~/.local/share/vault/work/vault.db
  backup:
    type: sqlite
    path: ~/.local/share/vault/work/backups/
```

Invoke every command with the same config path:

```sh
vault --config ~/.config/vault/work.yaml init
vault --config ~/.config/vault/work.yaml list
vault --config ~/.config/vault/work.yaml backup
```

When `storage.backup.path` ends in `/`, `vault backup` without `-o` appends the generated timestamped filename. With `-o`, the explicit path wins over the configured backup path.

## Paths summary

| Path | Default | Override |
|---|---|---|
| Config | `$HOME/.config/vault/config.yaml` | `--config <file>` |
| Primary database | `~/.local/share/vault/vault.db` | `storage.primary.path`, `storage.primary.local.path`, legacy `storage.path` |
| Backup file | `~/.local/share/vault/vault.backup.db` | `storage.backup.path`, `storage.backup.local.path`, `backup -o` |
| Migrations | `./migrations` or `~/.local/share/vault/migrations` | `VAULT_MIGRATIONS_DIR` |
| Keychain / Touch ID | Signed helper, TTL sessions, Touch ID enrollment | `VAULT_KEYCHAIN_HELPER`, `VAULT_NO_KEYCHAIN`, `VAULT_NO_TOUCH_ID` |

Migrations are resolved separately from the YAML config. Vault checks `VAULT_MIGRATIONS_DIR`, then `./migrations/0001_schema.sql`, then `$HOME/.local/share/vault/migrations/0001_schema.sql`, then falls back to `./migrations`.

## What is not configurable

Cryptographic parameters are fixed to preserve compatibility with Go Vault and are not read from the config file:

- Argon2id: time `3`, memory `65536` KiB, threads `4`, 32-byte key, 32-byte salt
- Auth hash: base64 SHA-256 of the derived key
- Value encryption: AES-256-GCM with a 12-byte nonce, base64 of nonce followed by ciphertext and tag
- Checksum: base64 SHA-256 of the plaintext value

There are no configuration keys for sync, network services, remote hosts, or crypto tuning.

## Configuration loading order

1. Early exits (`--help`, `-h`, `--version`, `-V`, `help`, `completion` as first argument) run before config loading.
2. `--config` is pre-scanned to choose the file.
3. YAML is parsed and merged over defaults.
4. Local-only validation runs; non-SQLite primary or backup types exit `1`.
5. The primary path is resolved, including legacy flat overrides and tilde expansion.
6. Vault opens SQLite and applies migrations before command dispatch.

If config loading or local-only validation fails, the command exits `1` and prints a `vault: ...` error to standard error.
