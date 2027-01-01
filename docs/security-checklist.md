# Security checklist

Date: 2026-12-29
Related: threat model `docs/threat-model.md`, roadmap SEC-13
ASVS 5.0.0 is used as a reference checklist structure; this document is not a certification.

Each row names evidence in this repository or an open roadmap item. Rows without evidence stay open.

| ID | Control | ASVS area | Evidence or open work | Status |
|---|---|---|---|---|
| SC-01 | Threat model exists with assets, adversaries, boundaries, assumptions, and out of scope items | Governance | `docs/threat-model.md` | Done |
| SC-02 | Secret values are not written to argv or environment by auth paths | Authentication | `tools/keychain-helper/vault-keychain-helper.m`, `packages/auth/src/keychain.blood`, `packages/auth/src/keychain_tests.blood` | Done |
| SC-03 | Keychain helper is signed, verifies before use, and never runs from a user writable cache | Authentication | `docs/adr/0010-keychain-sessions-and-touch-id.md`, `packages/auth/src/keychain.blood`, `tools/keychain-helper/` | Partial until stable signing in 0.2.0 |
| SC-04 | Passwords require a terminal no echo prompt and never come from pipes | Authentication | `packages/auth/src/auth.blood`, `docs/testing.md`; Mem-01 positional values open | Partial |
| SC-05 | Password policy rejects weak passwords and supports strong passphrases | Authentication | `packages/auth/src/auth.blood`, `packages/auth/src/auth_tests.blood`; SEC-07 | Done |
| SC-06 | Encrypted envelope and key derivation are documented and versioned | Cryptography | `docs/adr/0002-envelope-v2.md`, `docs/adr/0003-kdf-and-password-policy.md`, `packages/crypto/src/crypto_tests.blood`, `packages/store/src/fixture_tests.blood` | Done |
| SC-07 | Secret values are masked by default and shown only on explicit requests | Access control | `packages/cli/src/commands.blood`, `packages/ui` tests; SEC-12 | Partial |
| SC-08 | Output sanitizes untrusted text before rendering | Injection | `packages/ui/src/render.blood`; SEC-12 sentinel tests open | Partial |
| SC-09 | Files containing secrets use mode `0600` and reject symlink destinations | File handling | `packages/sqlite/src/sqlite.blood`, `packages/sqlite/src/sqlite_tests.blood`; SEC-10 | Done for database, sidecars, backups, pre restore, exports |
| SC-10 | Backups validate integrity and restore is rollback safe | File handling | `packages/sqlite/src/sqlite.blood`, `packages/sqlite/src/sqlite_tests.blood`, ADR-0005 | Partial, crash injection open |
| SC-11 | Database mutations use one transaction and fail closed | Data integrity | `packages/store/src/secrets.blood`, `packages/store/src/projects.blood`, `packages/store/src/store_tests.blood` | Done for secret and project mutations |
| SC-12 | Errors and logs never include secret values or derived keys | Logging | `docs/testing.md`; SEC-12 sentinel tests open | Partial |
| SC-13 | Reference fixtures remain byte unchanged and are read from copies | Data integrity | `docs/spikes/30-06-json-and-fixtures.md`, `spikes/probes/fixtures/manifest.txt`; ARC-10 CI guard open | Partial |
| SC-14 | Installer verifies checksums and fails closed | Supply chain | `install.sh`; SUP-01 | Open |
| SC-15 | CI actions are pinned to commits and do not run mutable scripts | Supply chain | `.github/workflows`, `.github/actions/setup-blood`; SUP-02 | Open |
| SC-16 | Release artifacts have provenance or an SBOM and signed checksums | Supply chain | `.github/workflows/release.yml`; SUP-03, SUP-05, SUP-12 | Open |
| SC-17 | Private vulnerability reporting and a security policy exist | Governance | SECURITY.md; SUP-06, COM-01 | Open |
| SC-18 | Compatibility policy covers schema, envelope, KDF, formats, and CLI SemVer | Governance | `docs/compatibility.md`; PRF-02 | Done |
| SC-19 | Repository secret scanning, push protection, and Dependabot are enabled | Governance | repository settings; COM-02 | Open |
| SC-20 | Documentation claims match tested behavior | Governance | `.github/scripts/ci/check-doc-claims.mjs`, `docs/testing.md`; DX-07 | Done for tracked claims |
| SC-21 | Keychain and Touch ID claims make no biometric encryption claim | Authentication | README, `docs/architecture.md`, `docs/adr/0010-keychain-sessions-and-touch-id.md`, site security pages | Done |
| SC-22 | Memory is wiped after key use where the language allows | Cryptography | `packages/crypto`; MEM-05 | Open |
| SC-23 | Fuzzing and property tests cover parsers and envelopes | Validation | roadmap; ARC-07 and fuzz work | Open |
| SC-24 | Independent security review is scheduled before G3 | Governance | roadmap SEC-16, SEC-17 | Open |
