# G0 spike index

Status: evidence collected on `macos-arm64` (macOS 26.6.2); `linux-x86_64` has not been run yet. G0 has not passed. The signoff described in AC-13 must land in a later reviewed commit after CI runs both matrix targets.

Probe command: `cd spikes && blood pkg fetch && blood test && blood run probes/portable.blood`.

| Unknown | Task | Verdict | Evidence | Claim scope | Observed targets | Unverified targets | Fallback | Fallback ADR |
|---|---|---|---|---|---|---|---|---|
| U-01 transactions | 30-01 | NO GO | [30-01](30-01-transactions.md): all six checks supported on `macos-arm64` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Use `sql.tx_write` / `sql.Db.begin`; rerun on Linux before DAT-01 closes | none |
| U-02 backup and restore | 30-02 | NO GO | [30-02](30-02-sqlite.md): no Online Backup API; `VACUUM INTO` returned `Error.Usage` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Verified checkpoint, lock, and file copy with `integrity_check` before replace | none |
| U-04 SQLite settings | 30-02 | NO GO | [30-02](30-02-sqlite.md): version 3.55.0, foreign keys supported; `secure_delete` and FTS5 rebuild failed | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Probe raw pragma or `bsqlite` path; document limit if unavailable | none |
| U-03 write_atomic mode and flush | 30-03 | NO GO | [30-03](30-03-file-modes.md): umask 022 gave 0644, umask 077 gave 0600; flush unverified | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | SEC-10 sets 0600 explicitly after atomic write; no crash claim until runtime flush proof | none |
| U-11 sidecar and backup modes | 30-03 | NO GO | [30-03](30-03-file-modes.md): umask 022 gave 0644 for primary, WAL, SHM; 0600 under 077; no journal; backup route unavailable | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | SEC-10 sets 0600 on files and 0700 on directories explicitly | none |
| U-05 process and signals | 30-04 | NO GO | [30-04](30-04-process.md): all seven checks supported on `macos-arm64` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Use `spawn_io` inherit options and exact exit mapping; rerun on Linux | none |
| U-08 test layers | 30-04 | NO GO | [30-04](30-04-process.md): listed layers present on `macos-arm64` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Add a small fake port only for a missing layer | none |
| U-06 std.json | 30-06 | NO GO | [30-06](30-06-json-and-fixtures.md): encode and decode round trip supported on `macos-arm64` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Small deterministic writer for output only if a target lacks it | none |
| U-07 keychain no argv and ACL | 30-05 | NO GO | [30-05](30-05-keychain.md): no argv add exit 2; signed `-T` ACL worked; unsigned helper denied | `macos-arm64` | `macos-arm64` | out of scope: `linux-x86_64` | Keep Keychain caching off by default, remove `-A` and argv secrets, stay on terminal unlock | [ADR-0004 draft](../adr/0004-keychain-access-control.md) |
| U-12 signing | 30-05 | GO | [30-05](30-05-keychain.md): helper ad hoc signed, verify exit 0, trusted same and copied path read, unsigned same path denied | `macos-arm64` | `macos-arm64` | out of scope: `linux-x86_64` | Use a stable signing identity before shipping a helper; otherwise keep caching off | not needed; GO fallback stated |
| Q-17 fixture UTF-8 | 30-06 | NO GO | [30-06](30-06-json-and-fixtures.md): 13 manifest files, 509 text fields, 0 invalid UTF-8, 33 BLOB cells excluded on `macos-arm64` | `macos-arm64`, `linux-x86_64` | `macos-arm64` | `linux-x86_64` | Keep strict UTF-8 decode with explicit errors; rerun on Linux | none |

## Deferred items

| Item | Reason deferred |
|---|---|
| U-09, U-10 | Later roadmap item; site dependency and install spike |
| U-12 audit budget | Budget decision, not a technical probe; signing is covered separately |
| U-13 | Repository visibility and Sigstore decision later |
| U-14 | Blood fuzz and reproducible build spike later |

## Closure notes

- Every `NO GO` row needs an accepted fallback ADR merged and linked before the row closes. Only U-07 currently links a draft ADR; the other `NO GO` rows have stated fallbacks and need ADRs or scope confirmation during signoff.
- Required CI contexts to enable in repository settings: `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)`.
- The signoff for AC-13 is intentionally absent from this working tree: it must be a later reviewed commit naming the evidence commit, reviewer, date, and completed green CI runs for both targets.
