# Compatibility and versioning policy

Date: 2026-12-29
Status: Accepted for v0.1.x
Related roadmap item: PRF-02

Vault protects existing data and scripts before 1.0. Compatibility has five independent axes. A change on one axis does not authorize a change on another.

## The five axes

| Axis | Current version | What counts as a change | Compatibility rule |
|---|---|---|---|
| Database schema | 1 | Tables, columns, indexes, triggers, constraints, or schema version in `vault_metadata` | Version 1 stays readable. New additive tables or columns keep version 1 readable and do not require an implicit upgrade. Destructive or type changing edits require a new schema version and explicit migration. |
| Secret envelope | 1 and 2 | Ciphertext layout, nonce handling, authentication tag, or associated data | Readers dual-read version 1 and version 2. Version 2 uses a random DEK wrapped by the password key and canonical AAD; it is written only after explicit `vault upgrade --apply`. Version 1 stays readable. |
| KDF descriptor | argon2id-v1 (and implicit v1 defaults) | Algorithm, salt, iteration or memory parameters, and stored descriptor fields | Version 2 vaults store the descriptor; legacy vaults use version 1 defaults. Changes are versioned and additive. Old parameters stay readable. Calibration changes require SEC-06 and an explicit upgrade path. |
| Export, JSON, audit, and grant formats | 1, fixture checked for env, JSON, and YAML exports | Field names, types, ordering rules, escaping, masking, and error JSON | Existing fields keep their meaning. New fields are optional. Removing or renaming a field needs a new format version and dual read. |
| CLI behavior and SemVer | 0.1.0 pre 1.0 | Commands, flags, exit codes, output streams, completion, and config paths | Before 1.0, breaking changes need a minor version bump and release notes. After 1.0, standard SemVer applies. Exit code meanings stay stable within a major version. `vault version` remains secret history; binary version stays `--version`. |

## Pre 1.0 rules

1. Read version 1 data in every release. Keep dual read when a version 2 format is added; do not drop version 1 read support before 1.0 without a recorded decision.
2. Never migrate a vault implicitly on open. Opening a version 1 vault changes no schema or envelope bytes.
3. Upgrade only with an explicit command, planned in PRF-03, with a verified backup, a visible plan, and a rollback path.
4. Additive tables and columns may be added inside schema version 1 only when old readers can still open the vault and existing queries keep working.
5. Fixtures under `testdata/vault-v1/` are frozen. Copy them to a temporary path for tests and never rewrite them in place. Their hashes live in `spikes/probes/fixtures/manifest.txt`.
6. Document every new format version in this file and link its test.

## Version matrix

| Surface | Version 1 | Version 2 | Evidence |
|---|---|---|---|
| Schema | Supported and frozen | Not defined | `packages/store/src/fixture_tests.blood`, `packages/store/src/vault_tests.blood`, migrations `0001_schema.sql` and `0002_search.sql` |
| Envelope | Supported and frozen | Supported; explicit upgrade from v1 | `packages/crypto/src/crypto_tests.blood`, `packages/store/src/fixture_tests.blood` |
| KDF descriptor | Fixed Argon2id parameters, no descriptor field | Stored `argon2id-v1` descriptor | `packages/crypto` and `packages/store` tests; SEC-06 will add descriptor version |
| Export formats | Env, JSON, and YAML fixtures readable; export shapes checked | Not defined | `testdata/vault-v1/exports/`, `docs/specs/0001-vault-local-blood/0002-sqlite-crypto-and-backup.md` |
| JSON and error output | `get --json` shape only; structured error schema planned in DX-02 | Not defined | `packages/cli/src/commands.blood` |
| Audit and grant formats | Not present in 0.1.x | Not defined | Roadmap phase 0.3 |
| CLI SemVer | `0.1.x` pre 1.0 | n/a | `packages/vault/src/main.blood`, release tags |

## Upgrade rules

- `vault upgrade --check` reports the current format and pending work; `vault upgrade --apply` takes a verified backup, migrates transactionally, and rolls back on failure.
- A newer schema version returns a clear error and leaves the file untouched.
- Every release notes whether schema, envelope, KDF, export, JSON, or CLI behavior changed.
- Compatibility tests run on fixture copies and label each format version they exercise.

## Change process

A change that touches any axis updates this file, adds or changes a test that names the format version, and records a decision in `docs/adr/` when the change alters an existing reader or writer contract.
