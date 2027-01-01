# ADR-0010 Keychain sessions and Touch ID through a signed helper

Date: 2027-01-01
Status: Accepted
Related: SEC-04, ARC-02, v0.1.3
Supersedes: ADR-0004 for v0.1.3

## Context

ADR-0004 disabled Keychain caching because `/usr/bin/security` could not accept a secret without argv and the old Touch ID helper compiled and ran from a user writable cache. Stage 0 showed a signed C helper using `Security.framework` and `-T` ACL can access a Keychain item on macOS arm64 without passing secrets in argv. Vault 0.1.2 added envelope v2 with a random DEK and a session policy seam.

## Decision

Ship a prebuilt signed helper `vault-keychain-helper` from `tools/keychain-helper`. It uses `Security.framework` and `LocalAuthentication`, reads secrets from stdin only, never writes secrets to argv, and is verified with `codesign --verify --strict` before use. For 0.1.3 the helper is ad hoc signed and verified by code signature and release packaging. Stable Developer ID signing and notarization remain 0.2.0 work.

Cache only the vault DEK and short lived session records, never the master password or derived KEK. `vault.biometric` stores the DEK for Touch ID enrollment through `vault register`; reading it requires a LocalAuthentication check in the helper. `vault.session` stores a JSON session record with vault id, key id, created, last used, idle expiry, and overall expiry. Every command verifies metadata against the database and updates last used time. Defaults are 15 minutes idle and 8 hours overall; `unlock --ttl <duration>` sets the overall lifetime. `lock` deletes the session, `lock --forget` deletes both items and legacy master items. Vault v1 vaults are not cached; they must be upgraded to envelope v2 first.

Touch ID is a convenience gate, not biometric encryption or a hardware key boundary. Missing biometrics, helper failure, or expiry falls back to the master password prompt.

## Consequences

Users on macOS with a signed helper can run agents with a TTL session while retaining a password fallback. On Linux, and on builds without the signed helper, commands prompt for the master password. The helper is included in macOS release archives and installed beside `vault`. The next signing step replaces ad hoc signing with a stable identity and notarization.
