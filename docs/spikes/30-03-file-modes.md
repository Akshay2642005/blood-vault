# 30-03 File modes and flushes (U-03, U-11)

| Field | Value |
|---|---|
| Roadmap task | 30-03 |
| Date | 2026-12-29 |
| Toolchain | Blood 0.0.22 |
| Commit | `19dd6ae` |
| Claim scope | `macos-arm64`, `linux-x86_64` |
| Targets observed | `macos-arm64` (macOS 26.6.2), `linux-x86_64` (CI run 52552707453) |
| Targets unverified | none |
| Probe command | `cd spikes && blood run probes/portable.blood` |

## Verdict

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-03 | `write_atomic` applies the requested mode, reports flushing behavior, and supports owner only output | NO GO | On both `macos-arm64` and `linux-x86_64`, `u03.write_atomic_mode` observed umask 022 gave `0644` and umask 077 gave `0600`. The expected secure mode is `0600`; umask 022 leaves the file readable by others, so owner only output is not guaranteed by `write_atomic`. Flushing is labeled unverified: source inspection shows `Fs.write_atomic(path, bytes)` and `Fs.write_durable(path, bytes, SyncMode)`, but this probe did not observe file data flush or directory entry flush at runtime. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | SEC-10 must set `0600` explicitly after atomic writes, or use a create call that sets the mode, and must not rely on umask. Treat flush as source inspection only until a runtime flush probe proves it. | [ADR-0007](../adr/0007-file-mode-fallback.md) |
| U-11 | Actual modes of the database, sidecars, rollback journal, `write_atomic` output, and backup route files under umask 022 and 077 | GO | On both `macos-arm64` and `linux-x86_64`, `u11.sqlite_modes` observed: umask 022 `primary=644 wal=644 shm=644 journal=missing write_atomic=644 backup_route=unavailable`; umask 077 `primary=600 wal=600 shm=600 journal=missing write_atomic=600 backup_route=unavailable`. No rollback journal appeared in the WAL workload, and no U-02 backup route produced a file, so both are recorded as missing or unavailable. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | The modes are known and recorded: SEC-10 must explicitly set `0600` on primary, `-wal`, `-shm`, rollback journal, backup, pre-restore, export, and temporary files, and `0700` on containing directories. If a later SQLite version changes sidecar modes, rerun this probe. | none |

## Flush evidence labels

| Item | Label | Basis |
|---|---|---|
| File data flush | unverified | No runtime observation in this probe. |
| Directory entry flush | unverified | No runtime observation in this probe. |
| `write_durable(path, bytes, SyncMode.{Ordered,Stable})` | source inspection | Public `std.sys.Fs` signature in toolchain 0.0.22. |

No crash durability claim is made from these observations.
