# 30-04 Process and test layers (U-05, U-08)

| Field | Value |
|---|---|
| Roadmap task | 30-04 |
| Date | 2026-12-29 |
| Toolchain | Blood 0.0.22 |
| Commit | `19dd6ae` |
| Claim scope | `macos-arm64`, `linux-x86_64` |
| Targets observed | `macos-arm64` (macOS 26.6.2), `linux-x86_64` (CI run 52552707453) |
| Targets unverified | none |
| Probe command | `cd spikes && blood run probes/portable.blood` |

## U-05 Process behavior

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-05 | A child process can inherit stdio, report exact status, forward signals, time out, clean up, and expose a terminal | GO | On both `macos-arm64` and `linux-x86_64`, `u05.exit_zero`, `u05.exit_nonzero`, `u05.inherited_stdio`, `u05.signal`, `u05.timeout`, `u05.cleanup`, and `u05.pty` all reported `supported`. Signal child ended by signal 15; timeout raised `IoError TimedOut` after 100 ms on `sleep 5`; cleanup left no live child. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Use `spawn_io` with `SpawnOptions { stdin: .Inherit, stdout: .Inherit, stderr: .Inherit }` for `run`, map `.Code` exactly and `.Signal N` to `128+N`, and forward signals through `std.sys.Process.kill`. Keep a supervisor seam so child execution can be replaced in tests. If a target regresses, rerun this probe before MEM-02 changes. | none |

## U-05 observed signatures

`std.sys.command(program)`, `std.sys.arg(mut cmd, value)`, `std.sys.timeout(mut cmd, ns)`, `std.sys.Process.run_status(cmd) -> Output`, `std.sys.spawn_io(cmd, SpawnOptions) -> IoChild`, `IoChild.wait()`, `IoChild.wait_within(ns)`, `IoChild.abort()`, `std.sys.Process.kill(pid, sig)`. `Exit` has `Code { code }`, `Signal { number }`, and `Unknown`. `Stream` and `StdinMode` include `Inherit`.

## U-08 Test layers

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-08 | Test layers exist for deterministic process and signal tests, or a fake port is planned | GO | On both `macos-arm64` and `linux-x86_64`, `u08.layers` reported `supported`: `Process.Test`, `Signals.Test`, `Stdio.Capture`, `Env.Test`, `Clock.Fixed`, `Random.Fixed`, `TempDir`, `MemFs`. Linux evidence: green `g0-probes` CI run 52552707453 at commit `19dd6ae`. | Use these layers directly. No fake port is needed for the checked layers. If a future layer is missing on a target, add a small in memory fake port for only the missing service and record it in the note for that target. | none |
