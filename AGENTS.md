# Repository Guide

Vault is a local secrets manager written in the Blood programming language. It uses a Blood workspace at the repository root with packages under `packages/`.

## Structure

- `workspace.blood`: workspace members and pinned toolchain
- `package.lock`: locked official Blood packages
- `packages/domain`: models, validators, aliases
- `packages/crypto`: Argon2id, AES GCM, SHA 256 helpers
- `packages/config`: YAML config loading
- `packages/auth`: password rules, prompt service, keychain and Touch ID helpers
- `packages/store`: migrations loader, SQL repository, search, versions
- `packages/sqlite`: backup and restore helpers
- `packages/ui`: pure terminal renderer
- `packages/cli`: parser, commands, transfer, run
- `packages/vault`: binary entrypoint and live layer wiring
- `site/`: Astro + Starlight marketing and documentation site (independent npm project, not a Blood package)
- `migrations/`: SQLite SQL migration files read at runtime
- `testdata/vault-v1/`: Go era compatibility fixtures
- `docs/`: product brief, specs, architecture, upgrade notes

## Commands

Run from the repository root:

```sh
blood check
blood test
blood build vault.main -o ./vault
blood run vault.main -- --help
blood lint
```

If the package lock is missing or dependencies changed, run `blood pkg lock`.

The site is a separate npm project:

```sh
cd site
npm ci
npm run check
npm run build
```

Run `npm run dev` from `site/` for the local site preview.

## Conventions

- Use `pub` and `priv` explicitly and qualify cross package items with `vault.<package>.<item>`.
- Keep `.Net` out of every package. Do not add FFI or `std.Unsafe`.
- Only `packages/vault` composes live layers. Libraries take services through `needs`.
- Keep SQL in `vault.store`. Commands call store operations and UI renderers, not SQL directly.
- Keep terminal rendering in `vault.ui` pure and sanitize every untrusted field.
- Keep secret values out of errors, logs, and masked output. Masking is the default; only `get --show` and `run` child environments reveal values.
- Migrations live in `migrations/` and are applied in sorted filename order. Keep schema version 1 compatible and preserve legacy sync tables and columns.
- Read BLOB columns from old Go rows with `CAST(... AS TEXT)` in SELECT queries. Keep INSERT and UPDATE statements plain.
- Tests live in sibling `*_tests.blood` files and replace services with memory SQLite, fixed clock, fixed environment, in memory files, captured stdio, or scripted password prompts.
- Do not open fixture databases in place. Copy them to a temporary path and remove the copy.
- Do not commit the built binary `vault`, `.blood/`, WAL or SHM sidecar files, or any real secret.

## Compatibility

The Go era schema and crypto formats are frozen. `testdata/vault-v1/` holds golden fixtures, crypto vectors, and export samples. Keep existing vault files readable by the Blood binary without a migration step.

## Keychain and Touch ID

- Keychain helpers live in `packages/auth/src/keychain.blood` and use `/usr/bin/security` and `/usr/bin/swift`.
- `vault unlock` caches a session key; `vault lock` clears it; `vault lock --forget` clears the cached master key too.
- Tests must set `VAULT_NO_KEYCHAIN=1` and/or `VAULT_NO_TOUCH_ID=1` so they never touch the login Keychain or show biometric prompts.
- Store cached values as base64 key bytes. Never log them or pass them to UI output.
