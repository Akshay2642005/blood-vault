# ADR-0004 Keychain access control and helper signing under no FFI

Date: 2026-12-29
Status: Superseded by ADR-0010
Accepted: 2026-12-29
Related: U-07, U-12 signing, SEC-03

## Context

`vault` currently calls `/usr/bin/security` from `packages/auth/src/keychain.blood`. The old code passes the secret in argv and uses `-A`, which lets any application read the item. The Touch ID helper is compiled and executed from a user writable cache directory. The project forbids FFI and `std.Unsafe`, so any Keychain access goes through an external helper or `/usr/bin/security`.

The Stage 0 probe in `docs/spikes/30-05-keychain.md` ran on `macos-arm64` with macOS 26.6.2, using a throwaway keychain under a temporary home. The no argv add form failed with exit 2. A helper signed ad hoc passed `codesign --verify --strict`, and `-T` ACL allowed the trusted helper at its path and a copied path while denying an unsigned helper at the same path with status -128.

## Decision

1. Turn Keychain caching of the master key and session key off by default.
2. Remove `-A` and remove every secret value from argv. Do not use `/usr/bin/security add-generic-password -w <secret>` in product code.
3. Keep secret entry and unlock on the terminal, with the session key held in process memory only.
4. Do not ship a Keychain backed cache until a signed helper with a stable code identity, a no argv secret entry path, and a recorded probe transcript exist. An ad hoc signed local helper is acceptable for tests only.
5. Keep the no FFI rule and do not add `std.Unsafe`.

## Options considered

1. Remove Keychain caching by default and require a future signed helper for opt in caching. This matches the failed no argv probe and the current code risks. Chosen.
2. Keep `/usr/bin/security` with `-w` and `-T`. This still puts a secret in argv and `-T` does not fix that. Rejected.
3. Add FFI bindings to Security framework. This breaks the project rule and widens the audit surface. Rejected.

## Consequences

Positive: no secret in argv, no `-A` exposure, and no user writable helper cache execution. Negative: macOS users type the password more often until a signed helper exists. Follow up: SEC-03 must remove the current helper and argv path; a later ADR may replace this one when a stable signing identity is available.
