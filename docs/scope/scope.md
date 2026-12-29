# Scope: Vault

Vault is a local secrets manager written in Blood. It keeps secrets in one SQLite file and serves a CLI and terminal UI with no network, sync, or account.

**Build approach:** Tracer Bullet (each feature is built end to end through every layer, working).
**Workflow:** Alpha (after `/develop`, `/check verify` on the real app).

_These are recommendations to keep your build orderly, not requirements. Skip anything that does not fit: if you already know how to build a feature, use `/develop` and skip `/architect`. You decide when a feature is `done`._

## At a glance

| # | Feature | Phase | Status |
|---|---------|-------|--------|
| 1 | Stage 0 spikes | Foundation | in-progress |

## Foundations

### 1. Stage 0 spikes · in-progress

Answer the open toolchain and platform questions with evidence, so later security and CLI work rests on proven capabilities.

**Done when:** every scoped unknown has a recorded `GO` or `NO GO` verdict with a fallback, the required `g0-probes` CI job passes on both targets, and the G0 index is signed off.

- [x] Design it (spec): `/architect stage 0 spikes`
- [ ] Build it: `/develop stage 0 spikes`
   - [ ] Probe workspace, portable runner, required CI job, and the U-01 transaction proof (AC-2, AC-3, AC-11, AC-12)
   - [ ] SQLite capability and file mode evidence (AC-4, AC-5)
   - [ ] Process, JSON, and fixture evidence (AC-6, AC-7, AC-9)
   - [ ] Keychain decision, G0 index, and signoff (AC-1, AC-8, AC-10, AC-13)
- [ ] Verify it: `/check verify stage 0 spikes`

Spec [0002](../specs/0002-stage-0-spikes.md) · code (filled by /develop)
