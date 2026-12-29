# 30-01 Transactions (U-01)

| Field | Value |
|---|---|
| Roadmap task | 30-01 |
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
| U-01 | Blood 0.0.22 transactions on memory and temp file SQLite commit, roll back, and force an error with two inserts | GO | On both `macos-arm64` and `linux-x86_64`, all six checks `u01.memory.commit`, `u01.memory.rollback`, `u01.memory.forced_error`, `u01.file.commit`, `u01.file.rollback`, `u01.file.forced_error` reported `supported`: committed count 2, rolled back count 0, forced SQL error count 0. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Keep the existing `sql.Db.begin` and `sql.tx_write` contract. If a later toolchain changes rollback behavior, rerun the probe and move DAT-01 to explicit SQL transactions. | none |

## Observed API

`sql.Db.begin(mode: sql.TxMode)`, `commit(tx_id)`, `rollback(tx_id)`, and the scoped helper `sql.tx_write(|mut t: sql.Tx| -> T { ... })` roll back on a raised error or explicit fail. `sql.sqlite.Memory` needs `Clock`; `sql.sqlite.Open(path, .{})` needs `Clock` and `Fs`.
