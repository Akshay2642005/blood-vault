# 30-02 SQLite capabilities (U-02, U-04)

| Field | Value |
|---|---|
| Roadmap task | 30-02 |
| Date | 2026-12-29 |
| Toolchain | Blood 0.0.22 |
| Commit | `19dd6ae` |
| Claim scope | `macos-arm64`, `linux-x86_64` |
| Targets observed | `macos-arm64` (macOS 26.6.2), `linux-x86_64` (CI run 52552707453) |
| Targets unverified | none |
| Probe command | `cd spikes && blood run probes/portable.blood` |

## U-02 Backup route

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-02 | A named backup route works while a live WAL source stays open, then restore passes `PRAGMA integrity_check` and row comparison | NO GO | On both `macos-arm64` and `linux-x86_64`: `u02.online_backup` reported `unsupported` (no Online Backup API exported by `sql.sqlite` 0.0.22, confirmed by source inspection); `u02.vacuum_into` reported `unsupported` (`VACUUM INTO` failed with `Error.Usage` while source stayed open). Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Use a verified file copy only after `PRAGMA wal_checkpoint(TRUNCATE)` and a lock, then run `PRAGMA integrity_check` on the copy before replacing it. This is the SEC-11 fallback design and needs its own crash and concurrency tests. | [ADR-0005](../adr/0005-sqlite-backup-fallback.md) |

## U-04 SQLite settings and behavior

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-04 | SQLite version 3.51.3 or later, `foreign_keys` behavior, `secure_delete` behavior, and FTS5 rebuild are available before and after a restore | NO GO | On both `macos-arm64` and `linux-x86_64`: `u04.version` reported `supported` (`sqlite_version=3.55.0`); `u04.foreign_keys_setting` and `u04.foreign_key_enforcement` reported `supported` (setting 1, invalid child rejected, valid child accepted); `u04.secure_delete` reported `unsupported` (`PRAGMA secure_delete=ON` failed); `u04.fts5_rebuild` reported `unsupported` (FTS5 rebuild command failed). Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. Before restore observations only; no U-02 restore route passed. | For secure delete, test whether `sql.sqlite` exposes an allowlisted pragma path or use `PRAGMA secure_delete` through raw `bsqlite`; if it stays unavailable, document the limit and rely on full disk encryption plus a separate review. For FTS5 rebuild, test whether `bsqlite` needs a build feature or a trusted option, or fall back to rebuilding `secrets_fts` with `INSERT INTO secrets_fts(secrets_fts) VALUES('rebuild')` only after that path is proved. Recheck every U-04 check after restore once U-02 has a passing route. | [ADR-0006](../adr/0006-sqlite-settings-fallback.md) |

Observed SQLite version is 3.55.0, above the roadmap minimum 3.51.3. `sql.sqlite.Open` sets `journal_mode=WAL`, `synchronous=NORMAL`, and `foreign_keys=ON`.
