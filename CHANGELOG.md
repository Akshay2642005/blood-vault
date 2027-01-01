# Changelog

All notable changes to Vault are documented here. Releases are tagged, built in CI on Linux x86_64 and macOS arm64, checksummed, and published on GitHub.

## [Unreleased]

## [v0.1.3] - 2027-01-01

### Added

- Restored macOS Keychain session caching through the signed `vault-keychain-helper` with `Security.framework`, stdin only secret handling, signature verification, and no runtime compilation.
- Added Touch ID enrollment and unlock through `vault register`, with `vault unlock` fallback to the master password on every command when no valid session exists.
- Added `vault unlock --ttl <duration>` with default 15 minute idle timeout and 8 hour overall session lifetime.
- Added `vault lock` clearing the session and `vault lock --forget` clearing Touch ID enrollment and legacy master items.
- Added macOS helper build and packaging in release archives and installer.
- Added ADR-0010 and updated Keychain, security, and site documentation for the session model.


## [v0.1.2] - 2027-01-01

### Security

- Added envelope v2 with a random DEK wrapped by the password key, canonical AAD binding, dual read v1 and explicit `vault upgrade --check/--apply` with a verified backup and transactional rollback.
- Added KDF descriptor storage, Argon2id RFC 9106 vector coverage and descriptor based derivation. Legacy vaults use version 1 parameters.
- Modernized new vault password policy: 15 character minimum, spaces and Unicode allowed, no composition rules, offline common password blocklist and grandfathered existing vaults.
- Added strict UTF-8 decoding for secret values, metadata only version listing and no decryption for existence checks.
- Added migration ledger with checksums, no DB side effects for lock and restore, transactional create and update paths, backup integrity check, restore sidecar cleanup and symlink rejection.
- Added session policy and SessionCache seam with disabled and in memory adapters. Keychain caching and Touch ID remain disabled under ADR-0004.
- Added `vault meta` for metadata only edits.

### Added

- Typed `SecretRef`, `EnvRef` and `CommandContext` in the domain package.
- Upgrade command and explicit format version reporting.


## [v0.1.1] - 2026-12-29

### Security

- Hardened file modes to explicit `0600` for the database, sidecars, backups, pre-restore files, and exports, with symlink rejection. Added real filesystem mode tests.
- Disabled macOS Keychain session caching and the Touch ID helper under ADR-0004. Vault no longer reads or writes `vault.master` or `vault.session`, passes keys in argv, uses `-A`, or compiles and runs Swift helpers from `~/.cache/vault`. `vault lock --forget` removes legacy Keychain items without reading them.

### Added

- Added threat model v1, security checklist, compatibility policy, and a CI check for removed documentation claims.
- **Stage 0 probe workspace.** A standalone `spikes/` Blood workspace runs portable G0 probes for transactions, SQLite capabilities, file modes, process behavior, JSON support, and fixture text. The `g0-probes` CI job runs the probe harness on Ubuntu and macOS.
- **Stage 0 evidence.** Six spike notes under `docs/spikes/`, a G0 index, a keychain safety test, and a draft keychain access control ADR record the observed verdicts, fallbacks, and open Linux checks.

## [v0.1.0] - 2026-12-26

The first Blood-native release of Vault: a local secrets manager in one SQLite file, with no network, sync, or server components.

### Added

- **Blood workspace.** Nine packages under `packages/` — domain, crypto, config, auth, store, sqlite, ui, cli, vault — on pinned Blood toolchain `0.0.22`.
- **Local SQLite vault.** Projects, environments, secret versions, metadata search with FTS5, and SQL migrations read at runtime.
- **Encrypted storage.** Argon2id derivation and AES-256-GCM envelopes, with schema version 1 compatibility preserved.
- **Full command set.** `init`, `register`, `unlock`, `lock`, projects, secrets, versioning, rotation, search, diff, dashboard, export/import, `run`, backup/restore and shell completion.
- **Keychain and Touch ID.** Session caching in the macOS login Keychain, a compiled Touch ID helper, and password fallback with `VAULT_NO_KEYCHAIN` / `VAULT_NO_TOUCH_ID` switches.
- **Terminal UI.** Pure string renderers with masking by default; values appear only via `get --show` or the child environment of `run`.
- **Installer and releases.** `install.sh` for Linux x86_64 and macOS arm64, `SHA256SUMS`, and GitHub release archives.
- **Automation.** Build, security, release and package change-detection workflows, `blood-lint.json`, and a smoke test script.

### Compatibility

- Existing Go-era vault databases open without a migration step. Schema version 1, Argon2id parameters, the AES-256-GCM envelope, checksums and export shapes are preserved.
- Legacy flat config keys `storage.type` and `storage.path` still override the primary path. Old sync and Postgres keys are ignored.

### Notes

- Blood crypto libraries are pre-alpha and unaudited. Treat Vault as a local development tool, not a production security boundary.
- Prebuilt archives support Linux x86_64 and macOS arm64 only. macOS Intel and other targets build from source.
