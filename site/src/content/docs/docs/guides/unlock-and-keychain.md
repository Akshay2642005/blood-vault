---
title: "Unlock, lock & Keychain"
description: "Use Vault unlock, Touch ID enrollment, Keychain session caching, TTL sessions, lock, and lock --forget on macOS."
---

Vault derives the encryption key from your master password and keeps the master password and derived key out of the Keychain. On macOS, the signed `vault-keychain-helper` can cache a short lived session key and enroll Touch ID for unlock. Linux and builds without the signed helper always use the master password prompt on a terminal.

## Unlocking

Every command that needs the vault key first looks for a valid session for the expanded primary vault path. If the session exists and is not expired, the command uses it and updates the last used time. Otherwise:

1. If Touch ID is enrolled and biometrics are available, Vault checks Touch ID through the signed helper.
2. If Touch ID is unavailable, declined, or not enrolled, Vault prompts for the master password with echo disabled.
3. On success, `vault unlock` creates a session. Other commands also create a default session on password unlock when the helper is available.

The master password always works on every command. Vault never reads a password from a pipe or environment variable.

## Register for Touch ID

```sh
vault register
```

`register` prompts for the master password, verifies the vault, and stores the vault DEK in the `vault.biometric` Keychain item. It does not store the master password or derived KEK. Touch ID is a convenience gate for unlock, not biometric encryption.

## Unlock and TTL

```sh
vault unlock
vault unlock --ttl 30m
vault unlock --ttl 2h
```

Default session policy is a 15 minute idle timeout and an 8 hour overall lifetime. `--ttl` accepts `s`, `m`, `h`, or `d` durations up to 7 days and sets the overall lifetime for that session.

## Lock and forget

```sh
vault lock
vault lock --forget
```

`vault lock` deletes the active `vault.session` item. `vault lock --forget` also deletes `vault.biometric`, legacy `vault.master`, and legacy session items. Locking does not modify the vault database.

## Helper and verification

The helper is built from `tools/keychain-helper/vault-keychain-helper.m`, signed, and installed beside `vault`. Before each use Vault runs `codesign --verify --strict`. Secrets pass to the helper only through standard input, never in argv. The helper never runs from `~/.cache` and Vault never compiles code at runtime.

For local tests, set `VAULT_KEYCHAIN_HELPER=/path/to/vault-keychain-helper` to override the helper path. With no helper, Vault falls back to password prompts and session caching is unavailable.
