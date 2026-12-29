# ADR-0005 Verified file copy backup fallback

Date: 2026-12-29
Status: Accepted
Related: U-02, SEC-11

## Context

`sql.sqlite` 0.0.22 exports no Online Backup API, and `VACUUM INTO` fails with `Error.Usage` while the source connection stays open on both `macos-arm64` and `linux-x86_64`. See `docs/spikes/30-02-sqlite.md`.

## Decision

Use a verified file copy as the SEC-11 fallback:

1. Acquire an exclusive lock on the vault.
2. Run `PRAGMA wal_checkpoint(TRUNCATE)`.
3. Copy the primary file and any remaining sidecars to a temporary path with mode `0600`.
4. Run `PRAGMA integrity_check` on the copy and open it to confirm the vault magic and schema.
5. Reject symlinks and existing targets, flush the temporary file, then atomically rename it into place.

## Consequences

Positive: no dependency on SQLite backup APIs that the current bindings do not expose. Negative: the lock and checkpoint protocol needs its own concurrency and crash tests, and copy time grows with database size. Follow up: SEC-11 must implement and test this path and switch back only if a future dependency adds a working backup API.
