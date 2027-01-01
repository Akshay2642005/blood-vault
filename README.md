# Vault

Vault is a local secrets manager written in Blood. It stores projects, environments, and encrypted secrets in one SQLite file, with optional local SQLite backup and restore. It has no network, sync, or Postgres features.

Website and documentation: https://blood-vault.pages.dev — [install guide](https://blood-vault.pages.dev/install), [documentation](https://blood-vault.pages.dev/docs), [artifacts](https://blood-vault.pages.dev/artifacts), [changelog](https://blood-vault.pages.dev/changelog).

See [CHANGELOG.md](CHANGELOG.md) for release history.

## Local only policy

Vault remains a local developer tool with no network sync until two releases land: an AWS-LC release and a stable Blood release. The repository is MIT licensed, so anyone may fork it and build a cloud or network side for an internal network at their own risk. That fork is not supported or endorsed by this project, and Vault itself does not add a cloud tier or sync service before those releases.

## Requirements

- Blood toolchain pinned by `workspace.blood` at `0.0.22`
- Clang 16 or newer for native builds
- SQLite FTS5 support through the Blood `sql.sqlite` package

## Install

Use the install script from a release web host or a GitHub raw URL:

```sh
curl -fsSL https://blood-vault.pages.dev/install | sh
```

or:

```sh
curl -fsSL https://raw.githubusercontent.com/Akshay2642005/vault/main/install.sh | sh
```

Choose a release with `VAULT_VERSION=0.1.3` or `--version 0.1.3`. The script installs `vault` into `~/.local/bin` and migrations into `~/.local/share/vault/migrations`.

Vault 0.1.x does not store keys in the macOS Keychain. After installing, run commands in a terminal and enter the master password when prompted. `vault unlock` verifies the password for that run only. `vault lock --forget` removes legacy Keychain items left by older versions.

## Security and compatibility

See the [threat model](docs/threat-model.md), [security checklist](docs/security-checklist.md), [compatibility policy](docs/compatibility.md), and [keychain decision](docs/adr/0004-keychain-access-control.md).

## Build and test

```sh
blood check
blood test
blood build vault.main -o ./vault
```

Run the binary with:

```sh
./vault --help
./vault --version
```

All workspace packages live under `packages/`. SQLite migrations live in `migrations/` and are read at runtime.

## Quick start

```sh
./vault init
./vault project create myapp
./vault set myapp/development/API_KEY --type api_key --tags backend,api
./vault get myapp/development/API_KEY
./vault get myapp/development/API_KEY --show
./vault list myapp/development
./vault version myapp/dev/API_KEY
./vault rotate myapp/development/API_KEY --length 32
./vault search API_KEY
./vault show myapp
./vault diff myapp/development myapp/staging
```

Environment aliases normalize to canonical names: `dev` to `development`, `stage` to `staging`, and `prod` to `production`. Command aliases are `ls`, `pr`, `rm`, and `find`.

## Transfer, run, backup, and restore

```sh
./vault export myapp/development -o secrets.env --mask
./vault import myapp/staging secrets.env
./vault run myapp/development --dry-run -- sh -c 'echo hello'
./vault run myapp/development -- sh -c 'echo "$API_KEY"'
./vault backup -o backup.db
./vault restore backup.db --force
```

Exports are written atomically. Unmasked exports contain plaintext secrets and print a warning.

## Configuration

Default configuration is read from `~/.config/vault/config.yaml` unless `--config FILE` is given.

```yaml
storage:
  primary:
    type: sqlite
    path: ~/.local/share/vault/vault.db
  backup:
    type: sqlite
    path: ~/.local/share/vault/vault.backup.db
```

Legacy flat keys `storage.type` and `storage.path` still override the primary path. Only SQLite is supported. Old sync and Postgres keys are ignored.

Set `VAULT_MIGRATIONS_DIR` to point at a different migrations folder. The default is `migrations`.

## Compatibility

Existing Go era vault databases open without migration. The schema version 1 layout, Argon2id parameters, AES-256-GCM envelope, checksums, and export shapes are preserved. Old sync tables and columns are left untouched. See `docs/UPGRADE.md` and `docs/architecture.md`.

## Exit codes

- `0` success, help, version, completion, empty list or search, and dry run
- `1` runtime, lookup, configuration, or input file failure
- `2` usage error
- `vault run` returns the child exit status, or 128 plus the signal number

## Security

- Master passwords are never stored, and prompts do not echo input.
- Secret values are masked by default and appear only with `--show` or in the `vault run` child environment.
- Errors and verbose output never include secret values.
- Backup, pre-restore, export, primary database, and sidecar files are written with mode `0600`; symlink destinations are rejected.
- Blood crypto libraries are pre alpha and unaudited. Treat this repository as a local development tool, not a production security boundary.

## Lock, unlock, and agents

On macOS, Vault can cache a short lived session key in the login Keychain through a signed helper, and Touch ID can unlock an enrolled vault. The master password always remains the fallback and the root secret.

```sh
./vault register
./vault unlock --ttl 2h
./vault lock
./vault lock --forget
```

- `vault register` verifies the master password and enrolls the vault DEK for Touch ID unlock. It does not cache the master password.
- `vault unlock` creates a session with a default 8 hour lifetime and 15 minute idle timeout. `--ttl` accepts `s`, `m`, `h`, or `d` durations such as `30m` or `2h`.
- While a session is valid, commands use it without asking for the password. Each use updates the last used time.
- `vault lock` clears the active session. `vault lock --forget` also removes Touch ID enrollment and legacy master items.
- `vault` never passes key material in command arguments and never compiles helpers at runtime. The helper is built and signed with the release, and its signature is verified before use.
- Touch ID is a convenience gate for unlock. It is not biometric encryption and the master password remains required when Touch ID is unavailable.
- Linux has no Keychain session cache and prompts for the master password on a terminal.

Environment flags for tests and automation:

- `VAULT_KEYCHAIN_HELPER=/path/to/vault-keychain-helper` overrides the helper path for local tests.
- `VAULT_NO_KEYCHAIN=1` skips legacy Keychain cleanup.
- `VAULT_NO_TOUCH_ID=1` is accepted for compatibility.
