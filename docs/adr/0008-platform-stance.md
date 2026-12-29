# ADR-0008 Platform stance

Date: 2026-12-29
Status: Accepted
Related: BLD-04, BLD-07

## Decision

Prebuilt releases are provided only for `linux-x86_64` and `darwin-arm64` while the Blood toolchain supports those targets. macOS on Intel, Windows, WebAssembly, and Linux arm64 are not supported targets. `install.sh` fails with a clear error on unsupported hosts. Source builds must be documented as untested unless a target is added to CI and the smoke matrix.

## Consequences

The project makes no cross platform promise it cannot test. Adding a target requires a release build, smoke test, and documentation update first.
