---
title: "Security model"
description: "Understand what Vault protects: AES-256-GCM encryption at rest, Argon2id keys, masked output, sanitized terminal text, Keychain session caching, and its limits."
---

Vault is a local developer secrets manager. It protects secrets at rest in one SQLite file and reduces accidental disclosure in terminal output. It is **not** a production security boundary, and its crypto libraries are not audited.

:::danger
Vault 0.1.2 is pre-alpha. Blood and its official crypto and SQLite libraries are pre-alpha and unaudited, and the compiler has known ownership checker gaps. Do not treat Vault as production-ready or audited, and do not use it as the only copy of secrets you cannot afford to lose.
:::

## What Vault protects

- **Encryption at rest:** secret values and version values are encrypted in SQLite with AES-256-GCM under a key derived from the master password.
- **Password verification:** the auth hash is a base64 SHA-256 of the derived key, compared in constant time; the master password itself is never stored.
- **No plaintext in search:** SQLite FTS5 indexes project id, environment, key, and tags only. Secret values are never indexed.
- **Masked output by default:** every command hides secret values except `get --show` and the child environment of `vault run`.
- **No echo prompts:** master passwords and prompted secret values are read through the terminal with echo disabled and never fall back to standard input.
- **Sanitized terminal output:** user-controlled metadata and displayed values pass through a renderer that neutralizes escape and control characters and contains no ANSI codes in machine formats.
- **No network:** no workspace package requests `.Net`; Vault has no server, sync, telemetry, or remote backup.
- **Explicit plaintext export:** export is a local file write that warns when values are unmasked and uses a mask option for safe file shapes.

## What Vault does not protect

- **Compromised same-user processes:** a valid Keychain session lets commands run without the password until TTL expiry or lock. `vault run` also exposes secrets in the child process environment.
- **Memory inspection or malware:** Vault does not defend against a compromised OS, debugger, keylogger, or malicious process running as your user.
- **Weak master passwords:** offline guessing against the SQLite file depends on password strength. Argon2id slows guesses, but there is no recovery key or rate limiting on a copied database.
- **Lost passwords:** Vault has no recovery mechanism. Without the master password, encrypted values and backups cannot be recovered.
- **Lost backups:** backups are explicit local files. There is no cloud sync or automatic backup.
- **Plaintext exports and backups on disk:** backups contain encrypted values but are still sensitive; unmasked exports contain plaintext. Vault writes these files with mode `0600`, but anyone with your OS account can still read them.
- **Hardware tokens or remote key services:** none are supported.

## Cryptographic design

| Purpose | Algorithm and parameters |
|---|---|
| Salt | 32 random bytes, stored base64 in `vault_metadata.salt` |
| Key derivation | Argon2id: time `3`, memory `65536` KiB, threads `4`, output length `32` bytes |
| Password verifier | Base64 SHA-256 of the derived 32-byte key, compared with a constant-time equality check |
| Secret encryption | AES-256-GCM with a random 12-byte nonce and no additional authenticated data |
| Stored ciphertext | Base64 of `nonce || ciphertext || tag` |
| Checksum | Base64 SHA-256 of the plaintext value, kept for metadata comparison and history |
| IDs | 16 random bytes rendered as hex |
| Generated tokens | Random bytes encoded with standard padded base64 |
| Encoding | Standard base64 for keys, envelopes, and checksums |

Master password rules at initialization: at least 8 characters with an uppercase letter, a lowercase letter, a digit, and a special character. Passwords are confirmed on `init`.

Buffers for passwords, keys, and decrypted values are zeroized where Blood ownership allows. Errors carry no secret values and no slices aliasing decrypted buffers.

:::note
These parameters are fixed to remain byte compatible with Go Vault. Changing them would break existing databases and is not configurable.
:::

## Masking rules

| Surface | Behavior |
|---|---|
| `vault get` human output | `********** (use --show to reveal)` unless `--show` |
| `vault get --json` | Value is `**********` unless `--show` is also passed |
| `vault get --show` | Reveals the value; JSON mode escapes it |
| `list`, `search`, `show`, `diff`, `version` | Metadata only; no values printed |
| `set`, `delete`, `rotate` | Status and metadata only; no values printed |
| `vault run --dry-run` | Secret count, command text, and variable names only |
| `vault run` | Values passed only in the child environment |
| `vault export --mask` | Fixed mask `********` for every value |
| `vault export` without mask | Plaintext file with a warning |
| `backup`, `restore` | Copy encrypted files and report paths only |

`vault get --show` is the only command that writes a secret value to standard output. `vault run` reveals values only to the child process environment, not to Vault's own output or dry run.

## Terminal sanitization and color

`vault.ui.clean_inline` processes every user-controlled field before layout or padding:

- ESC becomes `␛`
- Line feeds, carriage returns, and tabs become a single space in single-line fields
- Other C0 and C1 control bytes are dropped
- Display width uses Unicode text width rather than byte length

`get --show` also sanitizes its displayed value, so embedded line breaks display as spaces rather than splitting output lines.

Color follows `--no-color`, `--color auto|always|never`, and `NO_COLOR`. When disabled, no Vault output contains escape bytes. JSON output, exports, and completion scripts never contain ANSI codes.

Errors print `vault: <message>` to standard error. No error, verbose, or debug line includes a secret value, password, or derived key.

## Keychain and session caching

On macOS with the signed helper:

- `vault.biometric` stores the vault DEK for Touch ID enrollment through `vault register`.
- `vault.session` stores a short lived session record with created, last used, idle, and overall expiry times and the session key.
- The derived master key and master password are never stored.
- Secret material goes to the helper only through standard input, never in argv. The helper is signature verified with `codesign --verify --strict` and never runs from `~/.cache`.
- Touch ID is a convenience gate, not biometric encryption or a hardware key boundary. Missing biometrics, helper failure, or expiry falls back to the master password.
- `vault lock` deletes the session. `vault lock --forget` deletes the biometric item and legacy master items too.
- Linux and builds without the helper prompt for the master password on a terminal.

## `vault run` environment exposure

- Secrets are injected as environment variables into the child process and are visible to that process and any children it spawns.
- On most systems, processes running as the same user can read another process's environment. Only run trusted commands.
- With one token after `--`, Vault runs the token through `sh -c`. With two or more tokens, the first token executes directly with the remaining arguments, avoiding shell interpretation for its arguments.
- Dry run lists variable names only and never starts the child.
- The child's exit status is returned exactly, with signal deaths mapped to `128 + N`.

## Files and permissions

- Primary database defaults to `~/.local/share/vault/vault.db` with SQLite WAL mode and foreign keys through `sql.sqlite.Open`.
- Backups are encrypted SQLite copies; restore keeps a `<primary>.pre-restore` copy of the previous primary when one exists.
- Export, backup, pre-restore, primary database, and sidecar files use mode `0600` explicitly, independent of umask. Symlink destinations are rejected. Export writes atomically and warns when unmasked.
- The installer verifies release archive checksums when `SHA256SUMS` includes the asset. `VAULT_LOCAL_TARBALL` skips verification.
- Never commit a vault file, backup, plaintext export, or real secret to a repository. Test fixtures in the repository use dummy values and `VaultFixture1!`, which must never be used for real vaults.

## Reporting and audits

This release has not undergone a security audit. Treat findings from reading the code, Blood's pre-alpha status, and unaudited crypto/SQLite dependencies as open risk. Do not describe Vault as audited or production-ready.

For compatibility guarantees and known behavioral changes see [Compatibility](/docs/internals/compatibility).
