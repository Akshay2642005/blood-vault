---
title: "Testing"
description: "Run Vault's Blood checks, tests, lint, build, and smoke script; learn the 39-test suite, fixture strategy, and how to test Keychain and Touch ID safely."
---

Vault has 39 tests across 9 workspace packages, plus a pseudo-terminal smoke script. Tests replace live services with deterministic layers so they never touch a real home directory, login Keychain, biometric prompt, or network.

## Workspace commands

Run from the repository root:

```sh
blood check
blood test
blood lint
blood build vault.main -o ./vault
```

Additional commands:

| Command | Purpose |
|---|---|
| `blood test <file>` | Run one test file while iterating |
| `blood run vault.main -- --version` | Run the binary from source without building a separate file |
| `blood pkg lock` | Regenerate `package.lock` after an intentional dependency change |

Check the built binary:

```sh
./vault --version
./vault --help
```

## Test suite layout

Tests live in sibling `*_tests.blood` files:

| File | Tests |
|---|---|
| `packages/auth/src/auth_tests.blood` | 4 |
| `packages/cli/src/cli_tests.blood` | 2 |
| `packages/config/src/config_tests.blood` | 5 |
| `packages/crypto/src/crypto_tests.blood` | 6 |
| `packages/domain/src/domain_tests.blood` | 7 |
| `packages/sqlite/src/sqlite_tests.blood` | 3 |
| `packages/store/src/fixture_tests.blood` | 2 |
| `packages/store/src/store_tests.blood` | 3 |
| `packages/ui/src/ui_tests.blood` | 6 |
| `packages/vault/src/main_tests.blood` | 1 |

Total: **39 tests**.

Target specific files:

```sh
blood test packages/store/src/store_tests.blood
blood test packages/store/src/fixture_tests.blood
blood test packages/crypto/src/crypto_tests.blood
blood test packages/sqlite/src/sqlite_tests.blood
blood test packages/ui/src/ui_tests.blood
blood test packages/config/src/config_tests.blood
blood test packages/auth/src/auth_tests.blood
```

## Test layers

Packages receive services through Blood `needs` and tests use `provide` to substitute them:

- `sql.sqlite.Memory` for store tests that need no file
- `std.sys.MemFs` or temporary paths for filesystem tests
- `std.sys.Clock.Fixed` and `std.sys.Random.Live` where deterministic time matters
- `std.sys.Env.Fixed` with a fake home for config tests
- Captured stdio and scripted password prompts for auth and UI paths
- No network layer exists in any package

`vault.domain` and `vault.ui` have no service dependencies at all, so their tests are pure.

### Crypto tests

Crypto tests verify:

- Argon2id derivation matches Go fixture vectors
- SHA-256 and base64 helpers match fixture values
- AES-GCM fixtures decrypt correctly
- Encrypt/decrypt round trips work
- Invalid key sizes and tampered ciphertext fail safely
- Random tokens use standard padded base64

### Store and fixture tests

Store tests run migrations in memory, create vaults, reject wrong passwords, create projects with default environments, exercise secret create/update/rotate/delete, check version bumps and FTS metadata search, and verify JSON helper round trips.

Fixture tests copy files from `testdata/vault-v1/` to temporary paths under `/tmp`, apply migrations, unlock with the dummy fixture password `VaultFixture1!`, and verify:

- A Go-era vault lists projects, reads secrets, updates versions, and searches via FTS
- `legacy-sync.db` keeps its `secret_tombstones` and `sync_runs` rows intact after updates and deletes
- Search results carry no values

Do not open fixture databases in place; the tests always work on copies and remove them afterward.

### UI tests

UI tests check escape and newline sanitization, color wrapping and color-off behavior, masked output never containing the secret, revealed output containing the value, dry run listing names only, and deterministic rendering.

### Config and auth tests

Config tests check defaults, path expansion, nested and `local` storage shapes, legacy flat overrides, invalid YAML and non-SQLite rejection, and missing default versus explicit config behavior.

Auth tests check password acceptance, weak password rejection, double prompt confirmation, and error messages.

## Smoke script

```sh
bash scripts/smoke.sh
```

The script:

1. Runs `blood check`, `blood test`, and `blood build vault.main -o "$VAULT_BIN"` (default `./vault`).
2. Creates a temporary directory with a config pointing at temporary primary and backup files.
3. Allocates a pseudo-terminal with Python and sets `VAULT_NO_KEYCHAIN=1`.
4. Runs a full flow with the throwaway password `VaultSmokePass1!`: `init`, `project create`, `set`, masked and revealed `get`, `list`, `version`, `search`, `show`, `run --dry-run`, `run` with secret injection, masked `export`, `backup`, `restore --force`, and `completion bash`.
5. Asserts expected output, no leaked secret in masked or dry-run output, and exit codes.

The smoke script is the release gate used by CI alongside `blood check`, `blood lint`, and `blood test`.

## Security tests

- Sanitizer tests feed ESC and control bytes through renderers.
- Sentinel secret checks cover masked renderers and dry run output.
- Fixture tests use only dummy secrets and the dummy fixture password.
- Repository secret scanning is configured through `.gitleaks.toml`; do not commit real vaults, backups, exports, or credentials.

## Testing Keychain and Touch ID manually

Always disable Keychain and Touch ID for automated tests:

```sh
export VAULT_NO_KEYCHAIN=1
export VAULT_NO_TOUCH_ID=1
```

For manual checks of caching without touching your real Keychain, point a temporary config at a temporary database, run `init`, `unlock`, and `lock --forget`, then remove the temporary files. `init` caches keys for that exact path only, and `lock --forget` removes both Keychain items. See [Unlock, lock & Keychain](/docs/guides/unlock-and-keychain) for the full walkthrough.

## CI and releases

The release workflow runs `blood check`, `blood lint`, `blood test`, builds `vault.main`, verifies the package version matches the release tag, and runs the CI smoke script for `linux-x86_64` and `darwin-arm64`. `package.lock` pins official Blood packages to the `0.0.22` toolchain. The workspace guard script checks the expected workspace metadata.
