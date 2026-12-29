# ADR-0007 Explicit file mode and flush fallback

Date: 2026-12-29
Status: Accepted
Related: U-03, U-11, SEC-10

## Context

Under umask 022, `write_atomic`, the primary SQLite file, `-wal`, and `-shm` are created with mode `0644` on both targets. Umask 077 gives `0600`. The probe did not observe file data flush or directory entry flush at runtime, and no rollback journal or backup route file was produced. See `docs/spikes/30-03-file-modes.md`.

## Decision

SEC-10 must set `0600` explicitly on every secret bearing file and `0700` on every containing directory, regardless of umask. Do not rely on umask or on SQLite sidecar creation modes. Use source inspected flush calls only as a design input; make no crash durability claim until a runtime flush probe passes. Rerun the mode probe after any SQLite or Blood update.

## Consequences

Positive: every file has an explicit owner only mode requirement and tests can check it under umask 022 and 077. Negative: extra calls and tests are needed for each artifact, and crash durability stays unproven until a runtime probe exists. Follow up: SEC-10 must implement the explicit mode list and add runtime permission tests.
