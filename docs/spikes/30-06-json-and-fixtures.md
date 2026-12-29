# 30-06 JSON and fixture scan (U-06, Q-17)

| Field | Value |
|---|---|
| Roadmap task | 30-06 |
| Date | 2026-12-29 |
| Toolchain | Blood 0.0.22 |
| Commit | `19dd6ae` |
| Claim scope | `macos-arm64`, `linux-x86_64` |
| Targets observed | `macos-arm64` (macOS 26.6.2), `linux-x86_64` (CI run 52552707453) |
| Targets unverified | none |
| Probe command | `cd spikes && blood run probes/portable.blood` |

## U-06 JSON

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-06 | `std.json` exists and can encode and decode a small record | GO | On both `macos-arm64` and `linux-x86_64`, `u06.json` reported `supported`: `@derive(std.Json)` record encoded and decoded with matching `name` and `count` using `std.json.encode` and `std.json.decode`. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Use `std.json` with derived record types for `--json` output. If a future target lacks it, write a small deterministic JSON writer for output only and keep parsing limited to typed records. | none |

## Q-17 Fixture UTF-8 scan

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| Q-17 | Every text field in the v1 fixtures is valid UTF-8, using a fixed manifest and declared text scope | GO | On both `macos-arm64` and `linux-x86_64`, `q17.fixture_utf8` reported `supported`: `manifest_files=13 hashes_ok_before_after=true text_fields_scanned=509 invalid_utf8=0 blob_cells_excluded=33 skipped_missing=0`. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Keep strict UTF-8 decoding with explicit errors for text fields. If a future fixture has invalid bytes, record only counts and file and field names, never values, and add that case to the scan test. | none |

## Scan method

`spikes/probes/fixtures/manifest.txt` lists all 13 files under `testdata/vault-v1/` recursively in sorted order with their SHA-256 hashes. `spikes/probes/fixtures/text-scope.txt` lists every text table and column from `migrations/0001_schema.sql` applied to the fixture databases, every export file content field, and the declared BLOB columns `secrets.value` and `secret_versions.value`. The probe opens copies in a temporary directory, counts excluded BLOB cells, scans only declared text fields, prints only counts, and verifies the source hashes before and after. No fixture value is printed. The test `q17 invalid UTF-8 bytes are counted without returning values` in `spikes/probes/lib_tests.blood` proves that invalid bytes produce counts only.
