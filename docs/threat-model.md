# Vault threat model v1

Date: 2026-12-29
Status: Draft for v0.1.1, reviewed each release
Related roadmap item: SEC-13

## Scope

Vault is a local secrets manager in Blood. It stores one SQLite database on a workstation and exposes a command line tool and terminal UI. This model covers the code in this repository, the Blood toolchain in use, and the local files and Keychain items Vault reads or writes.

Vault is pre alpha and unaudited. It is not a production security boundary until the project gates after G1 and G3 are met.

## Assets

- Secret values stored as encrypted envelopes in SQLite.
- The master password and the derived key while a command runs.
- Plaintext exports, backups, and pre-restore copies created by the user.
- Secret metadata: project names, environment names, keys, tags, timestamps, checksums, and search indexes.
- Availability and integrity of the vault database and its backups.
- The integrity of the release binary, installer, CI workflows, and documentation claims.

## Adversaries

- A local user or process with the same OS account as the Vault user.
- A local user or process with read access to a copied vault file, backup, or export.
- Malicious input supplied through files, environment variables, terminal output, configuration, or imports.
- A supply chain attacker targeting Blood packages, GitHub Actions, or release artifacts.
- A mistaken user who loses the master password, exports plaintext to a shared location, or runs untrusted commands through `vault run`.

## Trust boundaries

- The OS account and host are trusted while a command runs. Files and memory accessible to that account are not protected from other processes under the same account.
- The master password is entered on a terminal. Vault does not read passwords from pipes, environment variables, or command arguments.
- Vault does not use the network at runtime. Dependency fetching and release downloads happen before runtime.
- The repository, toolchain, and release pipeline are trusted only as far as the pinned dependency and CI controls recorded in `docs/security-checklist.md`.
- The local SQLite file and its sidecars are protected by file mode `0600` and disk encryption when the host provides it. Schema metadata, search indexes, and ciphertext remain readable to a process with file access.

## Assumptions

- The host has a correctly protected user account, disk encryption, and a trusted operating system.
- The user chooses a strong master password. Password policy hardening lands in SEC-07.
- The user protects backups and exports. Unmasked exports are plaintext.
- The Blood toolchain binaries and dependencies match the committed lock and are not compromised.
- OS randomness, clock, and filesystem calls behave as expected; failure of these primitives is outside this model.

## Out of scope

- Root, kernel, hypervisor, and firmware attackers, and hardware keyloggers or screen capture.
- Memory forensics, swap inspection, cold boot attacks, and physical access to an unlocked host.
- A compromised Blood toolchain, compiler, package mirror, or operating system.
- Side channel attacks such as timing, cache, or power analysis.
- Denial of service against the host or storage exhaustion.
- Multi-user server deployment, network sync, and cloud secret managers.
- Protection against a process running as the same OS user that can read process memory or attach a debugger.

## Key risks and current controls

| Risk | Current control | Open work |
|---|---|---|
| Key material leaked through argv or environment | Keychain caching and argv secret writes removed in SEC-01 to SEC-03; passwords read from a terminal only | MEM-01 removes positional secret values from `set` and `rotate` |
| Cached keys readable by other processes | Keychain caching disabled; no Touch ID helper execution from a cache directory | SEC-04 session policy and ARC-02 session seam |
| World readable files | Explicit `0600` writes for database, sidecars, backups, pre-restore, and exports; symlink rejection | SEC-11 crash and restore hardening |
| Database corruption or stale sidecars | Backups and restore validation exist; SQLite version is above the minimum | SEC-11 integrity, concurrency, and rollback work |
| Weak crypto envelope or key derivation | Argon2id and AES-256-GCM with version 1 compatibility tests | SEC-05 envelope v2, SEC-06 KDF descriptor, SEC-07 password policy |
| Sensitive data in errors, logs, or UI | Masking by default, sanitized UI, no verbose dependency on secrets | SEC-12 redaction sentinels, MEM-07 sentinel sweep |
| Supply chain compromise | Locked Blood packages | SUP-01 installer checksum fail closed, SUP-02 action pinning, SUP-03 provenance and SBOM, SUP-05 release protection |
| Misleading security claims | Docs truth pass started in DX-07 | Threat model review each release; SEC-13 and G1 review |

## Review

Review this model each release and whenever a trust boundary changes. Record accepted residual risks in the release notes or an ADR.
