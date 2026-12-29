---
title: "Unlock, lock & Keychain"
description: "Understand Vault unlock and lock behavior, disabled Keychain session caching, disabled Touch ID, legacy item cleanup, and environment flags."
---

Vault derives the encryption key from your master password and keeps it in process memory for one command only. Vault 0.1.x does not cache keys in the macOS Keychain and does not use Touch ID. This follows accepted ADR-0004.

## How unlocking works

Every command that reads or changes vault data goes through the unlock flow:

1. If standard input is a terminal, ask for the master password with echo disabled.
2. Derive the key with Argon2id and verify it against the stored auth hash in `vault_metadata`.
3. If valid, run the command with the key in process memory only.
4. If not valid, or standard input is not a terminal, fail with a clear runtime error and exit `1`.

Wrong passwords return `vault: invalid password` and leave the database unchanged. Vault never reads a password from a pipe, environment variable, or command argument.

## Keychain session caching is disabled

`packages/auth/src/keychain.blood` no longer reads or writes the old `vault.master` and `vault.session` Keychain items. Keys are never passed in argv and items are never created with `-A`.

`vault lock` and `vault lock --forget` delete legacy Keychain items from older versions using `/usr/bin/security delete-generic-password`. They never read the secret back. Run `vault lock --forget` once after upgrading to remove old items.

## Touch ID is disabled

The Touch ID helper is disabled. Vault does not compile or run Swift code from `~/.cache/vault`, and Touch ID is not a security boundary.

## `vault unlock` and `vault register`

```sh
vault unlock
vault register
```

`vault unlock` asks for the master password on a terminal, verifies it, and prints `Password verified; session caching is disabled`. It does not persist a session for later commands.

`vault register` is disabled and returns `session caching is disabled; run commands in a terminal to enter the master password`.

## Lock and legacy cleanup

```sh
vault lock
vault lock --forget
```

| Command | Effect |
|---|---|
| `vault lock` | Deletes any legacy `vault.session` Keychain item |
| `vault lock --forget` | Deletes legacy `vault.session` and `vault.master` Keychain items |

Locking does not modify the vault database. With `VAULT_NO_KEYCHAIN=1`, the lock commands skip Keychain cleanup and still print `Vault locked`.

## Environment flags for tests and automation

| Variable | Effect |
|---|---|
| `VAULT_NO_KEYCHAIN=1` | Skips legacy Keychain cleanup. All commands already prompt for the master password on a terminal. |
| `VAULT_NO_TOUCH_ID=1` | Accepted for compatibility and has no effect because Touch ID is disabled. |

Any non-empty value other than `0` enables these flags; unset or `0` leaves them off.

```sh
export VAULT_NO_KEYCHAIN=1
export VAULT_NO_TOUCH_ID=1
```

For automation, allocate a terminal for commands that need the master password, or use `vault run` inside an existing terminal session.

## Manual testing with a temporary vault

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

No command writes to the login Keychain. `lock --forget` only removes legacy items for that path.

## Security guidance

- Any process that knows your master password or runs in a terminal you unlock can use it. Lock terminals when you step away.
- Locking does not erase data from SQLite or backups.
- Do not rely on Touch ID or the macOS Keychain as a security boundary for Vault 0.1.x.
