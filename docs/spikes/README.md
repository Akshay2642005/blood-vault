# G0 spike index

Status: G0 passed. Evidence was collected on `macos-arm64` (macOS 26.6.2) and `linux-x86_64` (Ubuntu 24.04 runner) from green `g0-probes` CI run [52552707453](https://github.com/Akshay2642005/vault/actions/runs/52552707453) at commit `19dd6ae`. See Signoff below.

Probe command: `cd spikes && blood pkg fetch && blood test && blood run probes/portable.blood`.

| Unknown | Task | Verdict | Evidence | Claim scope | Observed targets | Unverified targets | Fallback | Fallback ADR |
|---|---|---|---|---|---|---|---|---|
| U-01 transactions | 30-01 | GO | [30-01](30-01-transactions.md): all six checks supported on both targets | `macos-arm64`, `linux-x86_64` | both | none | Keep `sql.tx_write`; if toolchain changes rollback, rerun before DAT-01 closes | none |
| U-02 backup and restore | 30-02 | NO GO | [30-02](30-02-sqlite.md): no Online Backup API; `VACUUM INTO` returned `Error.Usage` on both targets | `macos-arm64`, `linux-x86_64` | both | none | Verified checkpoint, lock, and file copy with `integrity_check` before replace | [ADR-0005](../adr/0005-sqlite-backup-fallback.md) accepted |
| U-04 SQLite settings | 30-02 | NO GO | [30-02](30-02-sqlite.md): version 3.55.0 and foreign keys supported; `secure_delete=ON` and FTS5 rebuild failed on both targets | `macos-arm64`, `linux-x86_64` | both | none | Probe raw pragma or `bsqlite` path; document limit if unavailable | [ADR-0006](../adr/0006-sqlite-settings-fallback.md) accepted |
| U-03 write_atomic mode and flush | 30-03 | NO GO | [30-03](30-03-file-modes.md): umask 022 gave 0644, umask 077 gave 0600 on both targets; flush unverified | `macos-arm64`, `linux-x86_64` | both | none | SEC-10 sets 0600 explicitly; no crash claim until runtime flush proof | [ADR-0007](../adr/0007-file-mode-fallback.md) accepted |
| U-11 sidecar and backup modes | 30-03 | GO | [30-03](30-03-file-modes.md): modes known under both umasks on both targets; 0644 under 022, 0600 under 077; no journal or backup file produced | `macos-arm64`, `linux-x86_64` | both | none | SEC-10 sets 0600 on files and 0700 on directories explicitly | none |
| U-05 process and signals | 30-04 | GO | [30-04](30-04-process.md): all seven checks supported on both targets | `macos-arm64`, `linux-x86_64` | both | none | Use `spawn_io` inherit options and exact exit mapping; rerun before MEM-02 changes | none |
| U-08 test layers | 30-04 | GO | [30-04](30-04-process.md): listed layers present on both targets; no fake port needed | `macos-arm64`, `linux-x86_64` | both | none | Add a small fake port only for a missing layer | none |
| U-06 std.json | 30-06 | GO | [30-06](30-06-json-and-fixtures.md): encode and decode round trip supported on both targets | `macos-arm64`, `linux-x86_64` | both | none | Small deterministic writer for output only if a target lacks it | none |
| U-07 keychain no argv and ACL | 30-05 | NO GO | [30-05](30-05-keychain.md): no argv add exit 2; signed `-T` ACL worked; unsigned helper denied | `macos-arm64` | `macos-arm64` | out of scope: `linux-x86_64` | Keep Keychain caching off by default, remove `-A` and argv secrets, stay on terminal unlock | [ADR-0004](../adr/0004-keychain-access-control.md) accepted |
| U-12 signing | 30-05 | GO | [30-05](30-05-keychain.md): helper ad hoc signed, verify exit 0, trusted same and copied path read, unsigned same path denied | `macos-arm64` | `macos-arm64` | out of scope: `linux-x86_64` | Use a stable signing identity before shipping a helper; otherwise keep caching off | none |
| Q-17 fixture UTF-8 | 30-06 | GO | [30-06](30-06-json-and-fixtures.md): 13 manifest files, 509 text fields, 0 invalid UTF-8, 33 BLOB cells excluded on both targets | `macos-arm64`, `linux-x86_64` | both | none | Keep strict UTF-8 decode with explicit errors | none |

## Deferred items

| Item | Reason deferred |
|---|---|
| U-09, U-10 | Later roadmap item; site dependency and install spike |
| U-12 audit budget | Budget decision, not a technical probe; signing is covered separately |
| U-13 | Repository visibility and Sigstore decision later |
| U-14 | Blood fuzz and reproducible build spike later |

## Closure notes

- U-07 links accepted ADR-0004, U-02 links ADR-0005, U-04 links ADR-0006, and U-03 links ADR-0007. Every `NO GO` row has an accepted fallback ADR.
- Required CI contexts: `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)`. Both ran green in run 52552707453; repository settings must still mark them required. The `security / dependency-review` job fails because Dependency graph is not enabled in repository settings, which is outside this change.
## Signoff

| Field | Value |
|---|---|
| Gate | G0 passed |
| Evidence commit | `19dd6ae` |
| Reviewer | Akshay B, repository owner |
| Date | 2026-12-29 |
| CI run | [52552707453](https://github.com/Akshay2642005/vault/actions/runs/52552707453), green on `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)` |
| Required checks | `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)` active on `main` |
| Confirmation | AC-1 to AC-12 checked; every verdict is `GO` or `NO GO` with an accepted fallback ADR where `NO GO`; fixture hashes unchanged |
