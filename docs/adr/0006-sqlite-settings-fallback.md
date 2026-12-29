# ADR-0006 SQLite settings fallback

Date: 2026-12-29
Status: Accepted
Related: U-04, SEC-11, DAT-01

## Context

On both targets the pinned SQLite reports version 3.55.0, sets `foreign_keys=ON`, and enforces foreign keys. `PRAGMA secure_delete=ON` fails and the FTS5 rebuild command fails through `sql.sqlite` 0.0.22. See `docs/spikes/30-02-sqlite.md`.

## Decision

Keep `foreign_keys=ON` and reject mutations that violate foreign keys. Do not assume `secure_delete` or an FTS5 rebuild command is available. Document the secure delete limit, prefer encrypted disks and checkpointed cleanup, and revisit raw `bsqlite` support for `secure_delete` in a later dependency update. For search, rebuild only through an explicit SQL path after it is proved; otherwise leave the FTS5 index as created and record the limitation.

## Consequences

Positive: no silent reliance on missing pragmas. Negative: deleted plaintext metadata may remain in free pages until overwritten or cleaned, and FTS5 maintenance cannot claim rebuild support. Follow up: SEC-11 and the later maintenance work must test a raw `bsqlite` route or record the residual risk.
