---
title: "Unlock, lock & Keychain"
description: "Understand Vault unlock and lock behavior, macOS login Keychain caching, Touch ID unlock with password fallback, register, and automation environment flags."
---

Vault derives the encryption key from your master password and never stores the password itself. On macOS, it can cache the derived key and an active session key in the login Keychain so commands do not prompt every time.

## How unlocking works

Every command that reads or changes vault data goes through the unlock flow:

1. Load the cached session key for the primary vault path from the macOS login Keychain (unless `VAULT_NO_KEYCHAIN` is set).
2. Validate it against the stored auth hash in `vault_metadata`.
3. If valid, run without prompting.
4. If not valid and standard input is a terminal, prompt for the master password with echo disabled, derive the key, verify it, and cache both the master key and session key.
5. If not valid and standard input is not a terminal, fail with `vault: vault is locked; run \`vault unlock\`` and exit `1`.

Wrong passwords return `vault: invalid password` with exit `1` and leave the database unchanged. Vault never falls back to reading a password from a pipe or standard input.

## Keychain storage

On macOS, `packages/auth/src/keychain.blood` manages generic password items with `/usr/bin/security`:

| Service | Account | Stored value |
|---|---|---|
| `vault.master` | Primary vault path | Base64 of the 32-byte derived key |
| `vault.session` | Primary vault path | Base64 of the active session key |

Items are created with `-A` (allow any application to access), so other processes running as the same OS user, including coding agents, can read the session key while the vault is unlocked. The unlock flow validates cached keys against the vault auth hash, so stale or mismatched keys fall back to the password prompt instead of unlocking the wrong vault.

Because the account is the expanded primary vault path, separate config files pointing at different databases have separate Keychain items, while two configs pointing at the same path share them.

:::tip
Keychain access is macOS-specific. On other platforms the helper cannot read or write the login Keychain, so commands fall back to the interactive password prompt.
:::

## Unlock with Touch ID or password

```sh
vault unlock
```

`vault unlock` behaves in this order:

1. **Already unlocked:** If the cached session key is present and valid, it prints `Vault is already unlocked` and exits `0`.
2. **Touch ID:** If a cached master key exists and `VAULT_NO_TOUCH_ID` is not set, Vault asks LocalAuthentication for Touch ID. A successful biometric check validates the master key, caches the session key, and prints `Vault unlocked`.
3. **Password fallback:** If Touch ID is unavailable, disabled, or fails, Vault prompts for the master password with echo disabled and caches both keys.

Touch ID support compiles a small Swift helper once using `/usr/bin/swiftc` and caches the source and binary under `~/.cache/vault/`. It requires macOS with biometric support and a cached master key; the master password remains the fallback.

## Register an existing vault

```sh
vault register
```

Use `register` after installing Vault on a machine with an existing vault file:

- Fails if the vault is not initialized.
- Fails if the Keychain is disabled with `VAULT_NO_KEYCHAIN`, or if writing either Keychain item fails.
- Prompts for the master password with echo disabled, unlocks the vault, and caches both master and session keys.

It prints `Vault registered on this machine` on success.

## Lock and forget

```sh
vault lock
vault lock --forget
```

| Command | Effect | Next command |
|---|---|---|
| `vault lock` | Deletes the `vault.session` Keychain item | Needs `vault unlock`, Touch ID, or the master password |
| `vault lock --forget` | Deletes both `vault.session` and `vault.master` | Needs the master password; Touch ID cannot work until a password unlock or `register` caches the master key again |

Locking does not modify the vault database. With the Keychain disabled the lock commands still print `Vault locked` and perform no Keychain writes.

## When keys are cached

| Action | Caches master key | Caches session key |
|---|---|---|
| `vault init` | Yes, best effort | Yes, best effort |
| `vault register` | Yes, required | Yes, required |
| Password unlock during any command | Yes, best effort | Yes, best effort |
| Touch ID in `vault unlock` | Keeps existing | Yes |
| `vault lock` | No change | Clears |
| `vault lock --forget` | Clears | Clears |

Keychain writes during `init` and normal command prompts ignore failures, so Vault still works where the Keychain is unavailable. If a cached key is deleted or the OS Keychain errors, commands fall back to prompting.

## Environment flags for tests and automation

| Variable | Effect |
|---|---|
| `VAULT_NO_KEYCHAIN=1` | Disables all Keychain reads and writes. Every command that needs the key uses the interactive password flow. `vault register` fails with `keychain is disabled; cannot register this vault`. |
| `VAULT_NO_TOUCH_ID=1` | Skips the Touch ID prompt and uses the password flow. |

Any non-empty value other than `0` enables these flags; unset or `0` leaves them off.

```sh
export VAULT_NO_KEYCHAIN=1
export VAULT_NO_TOUCH_ID=1
```

For automation and tests, use both flags so nothing touches the real login Keychain or shows a biometric prompt.

## Manual testing with a temporary vault

To try Keychain flows without modifying your real vault, point a temporary config at a temporary database:

```sh
cat > /tmp/vault-test-config.yaml <<'YAML'
storage:
  primary:
    type: sqlite
    path: /tmp/vault-keychain-test.db
  backup:
    type: sqlite
    path: /tmp/vault-keychain-test-backup.db
YAML

vault --config /tmp/vault-test-config.yaml init
vault --config /tmp/vault-test-config.yaml unlock
vault --config /tmp/vault-test-config.yaml lock --forget
```

`init` caches keys for that temporary path only. Always finish with `lock --forget` to remove both Keychain items, then delete the temporary files.

## Security guidance

- Unlocked means any process under your OS user can run Vault commands without a password. Lock when you step away.
- Use `vault lock --forget` on shared machines.
- On a machine where you do not want persistent caching, export `VAULT_NO_KEYCHAIN=1`.
- A cached key in the Keychain is only as protected as your OS login session and Keychain settings.
- Locking does not erase data from SQLite or backups; it only clears cached keys.
