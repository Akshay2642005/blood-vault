## How to read this roadmap

| Label | Meaning |
|---|---|
| **P0** | Gate- or release-blocking. Do first. A phase gate cannot be signed with a P0 open. |
| **P1** | Required for the phase gate. |
| **P2** | Important; may slip one phase with a written reason in the release note/issue. |
| **P3** | Exploratory or evidence-gated. Needs an ADR + user evidence + capability proof before scheduling. |
| **S** | ≤ 2 working days (one experienced maintainer). |
| **M** | 3–10 working days. |
| **L** | 11–25 working days. Split before starting if larger. |
| **Gate G0–G4** | Evidence checkpoint. Gates are fixed; dates are hypotheses and move. |
| **[C] [E] [S] [I] [?]** | Code-verified, empirically observed, external source, inference, unverified gap. Used mainly in the full report. |

**Decision rules for new work.** Before scheduling anything, answer:

1. Does it work fully offline with no mandatory network dependency?
2. Does it reduce (or at least not expand) which processes/agents can read plaintext without approval?
3. Can its acceptance criteria be proven by an automated interface-level test (or a documented OS-boundary test)?
4. Does it keep schema v1 + Go-era fixtures readable without implicit migration, or ship behind an explicit version and `vault upgrade` with verified backup?
5. What exact user-facing claim does it enable, and what test backs it?
6. Does it enlarge the trusted computing base faster than tests/audit can cover?
7. For P3 bets: is there user evidence, a standards obligation, or a Blood capability proof?

---

## Vision and positioning

**Vision.** Vault is the offline developer vault you can keep for a decade: one file, one master password, no account, no network, and a clear, testable boundary between you, your scripts, your agents, and your secrets.

**Who it is for.** Solo developers who refuse to keep secrets in plaintext `.env` files or a SaaS control plane; air-gapped/regulated-lab/homelab individuals; agent-heavy solo developers **once** brokered, scoped access exists; tiny offline handoff via encrypted bundle.

**Who it is not for.** Multi-user teams, enterprise governance/SSO/SCIM/audit buyers, CI/CD fleets, multi-device sync, formal compliance procurement pre-audit. Those markets belong to identity/cloud platforms; Vault stays local.

**Positioning.** Vault sits between local-first primitives (`age`, SOPS, `pass`, `direnv`, `fnox`, `SecretSpec`) and cloud platforms (`1Password Environments`, Bitwarden, Doppler, Infisical, HashiCorp/OpenBao). Encryption is commoditized and convenient local delivery is being commoditized; Vault differentiates on **offline guarantees, transparent/auditable local storage, least-privilege per-command/agent safety, and developer workflow fit**.

### Guiding principles

1. **Offline is an invariant, not a feature.** No user-data network calls, no accounts, no telemetry, no update pings.
2. **Least privilege at every boundary.** Random TTL sessions, `run --only`, scoped grants, owner-only files, scoped agents.
3. **Honesty is a security control.** Every security/behavior claim is tested or removed; no "production", "audited", "unbreakable", or "biometric encryption" claims before the gates.
4. **Compatibility is a contract.** Schema v1, envelope v1, Go-era fixtures, and export shapes stay readable; migration is explicit with verified backup.
5. **Boring, versioned cryptography.** Argon2id + AES-256-GCM, DEK/KEK envelope, canonical AAD, per-vault KDF descriptor; no custom primitives; PQ-aware only where public-key features appear.
6. **Test at the interfaces callers use.** CLI dispatch acceptance tests, real-file SQLite tests, fixture tests, tamper/sentinel/property/fuzz suites — not helper-only tests.
7. **Fail closed on safety paths.** Installer checksum, corrupted backup, failed restore, auth/AAD mismatch, usage errors before side effects.
8. **Data is sacred.** Transactional mutations, verified snapshots, rollback-able restore/upgrade, destructive-action guards.
9. **Small surface, sharp defaults, optional power.** CLI-first, quiet TUI, no auto-loading secrets into shells; agents opt-in.
10. **Trust is earned in public.** Signed/attested releases, disclosure policy, threat model, independent review, two maintainers, versioned docs.
11. **One source of truth per rule.** A path grammar, format rule, version string, or permission policy lives in one module.
12. **Runnable by one person, then two.** Runbooks documented so a second maintainer can cut a release or handle a disclosure.

### Explicit non-goals

| # | We will not build / claim | Instead |
|---|---|---|
| NG-01 | Cloud sync, team server, RBAC/SSO/SCIM, hosted control plane, Postgres/re-activated sync tables | Single-user local vault; offline encrypted bundles for handoff |
| NG-02 | A `get_secret`-style MCP tool or plaintext values in model/agent context | Scoped grants + allowlisted `run` + stdio broker with metadata/run tools only |
| NG-03 | Telemetry, analytics, crash upload, update checks, silent network calls | Local diagnostics (`doctor --bundle`) the user chooses to share; GitHub release counts only |
| NG-04 | "Production security boundary", SOC 2/HIPAA/FIPS/PCI, "military-grade", unqualified "encrypted with Touch ID", PQC-compliance claims pre-audit | Keep pre-alpha warning; publish threat model + evidence; claim only tested behavior |
| NG-05 | Custom crypto or home-grown public-key sharing formats | Argon2id + AES-256-GCM from Blood; interoperate with age (PQ-default) if recipients are ever added |
| NG-06 | Secrets in argv, world-readable files, default env-var exposure, or logs | stdin/FD/`--value-file`, TTY prompt, `get --raw`, 0600 files, `run --only` |
| NG-07 | "Unlocked vault = trusted machine"; auto-loading secrets on every `cd` | TTL sessions, per-run approval, `--only`, opt-in hooks, lock indicator |
| NG-08 | TUI/GUI-first redesign or native app before CLI excellence | CLI/scripting contract first; optional approval companion only in 0.4+ with evidence |
| NG-09 | SQLCipher/whole-metadata encryption in the near term | Document metadata as non-secret; secure delete/maintenance; optional sensitive-tag exclusion; ADR first |
| NG-10 | Windows/macOS Intel/WASM/browser-vault promises on today's Blood | Honest platform docs; linux-arm64 in 0.2; Windows spike in 0.3, support only if Blood supports it |
| NG-11 | Implicit/automatic format migration on open; breaking Go-era fixtures | Dual-read old formats; explicit `vault upgrade` with verified backup and rollback |
| NG-12 | Source-available/BSL/Fair-Core license; per-seat or per-identity pricing | MIT stays; optional sponsorship, support, training, signed/convenience services only |
| NG-13 | Deleting legacy sync tables or renaming `vault version` (secret history) | Keep tables untouched; add `history` alias; only remove in a major release with migration |
| NG-14 | Public launch before Gate G1 | Gate review first, then launch with honest pre-alpha framing |
| NG-15 | Feature parity with cloud platforms (dynamic provider secrets, team sharing, revocation across machines) | Local generation/rotation metadata and reminders only; label what it is |
| NG-16 | Implicit password reads from pipes or non-TTY prompts | Explicit `--stdin`/`--password-fd`/`--value-file`; never auto-consume a pipe as a password |

---

## Where Vault is today (2026-12-26, v0.1.0)

### Snapshot

| Area | State | Evidence |
|---|---|---|
| Product | 21 commands (`init`, `unlock`, `lock`, `register`, `set`, `get`, `list`, `delete`, `project`, `version` [history], `rotate`, `import`, `export`, `run`, `search`, `show`, `diff`, `backup`, `restore`, `completion`, `help`); aliases `ls`, `pr`, `rm`, `find`; env aliases `dev`/`stage`/`prod` | `packages/ui/src/help.blood`, `packages/cli/src/commands.blood` |
| Contracts | Exit `0` success/help/version/completion/empty/dry-run; `1` runtime/config/IO; `2` usage; `run` propagates child status; masked by default; `NO_COLOR` respected | `packages/cli/src/cli.blood`, `packages/ui/src/ui.blood`, docs |
| Stack | Blood `0.0.22`; packages `domain`, `crypto`, `config`, `auth`, `store`, `sqlite`, `ui`, `cli`, `vault`; no `.Net`; schema v1 + legacy sync tables preserved; FTS5 metadata search | `workspace.blood`, `package.lock`, `migrations/` |
| Crypto | Argon2id (m=64 MiB, t=3, p=4, 32-byte salt) + AES-256-GCM; one derived key for auth + encryption; empty AAD; plaintext metadata; checksum stored but not verified | `packages/crypto/src/crypto.blood`, `packages/store/src/secrets.blood` |
| Tests | 39 tests: ui 6, crypto 6, config 5, auth 4, sqlite 3, cli 2, domain 7, vault 1, store 5. Root `scripts/smoke.sh` not in CI | `packages/*/src/*_tests.blood`, `.github/workflows/ci-pr.yml` |
| Distribution | Prebuilt Linux x86_64 + macOS arm64; unsigned checksummed archives; `curl`-piped installer with **fail-open** checksum; no package manager | `.github/workflows/release.yml`, `install.sh` |
| Site/repo | Public Astro/Starlight site (18 pages) + GitHub repo created 2026-12-26; 1 contributor, 0 stars/issues; no SECURITY/CONTRIBUTING/COC/templates; secret scanning + Dependabot disabled at check time | GitHub API, `site/` |
| Support | Linux has no session cache; macOS Keychain/Touch ID is macOS-only; Touch ID helper is compiled into `~/.cache/vault` | `packages/auth/src/keychain.blood`, `packages/cli/src/commands.blood` |

### The gaps that define the roadmap

**Security & data integrity (P0 unless noted):**

- Keychain items use `-A`, so any same-user process can read cached master/session keys; the key is passed via `-w` argv.
- Touch ID only gates an explicit `unlock` CLI path through a helper compiled/executed from a user-writable cache; the Keychain item has no biometric ACL.
- Session key equals the derived master key; no TTL/idle expiry; master cached by default.
- One key authenticates and encrypts; no DEK/KEK; no `key_id`; KDF params hardcoded; no rekey or password change.
- Envelope v2 needed: empty AAD lets ciphertext rows be swapped between secrets/environments/versions; no envelope version header.
- Checksum is unkeyed and never verified on reads; non-UTF-8 is silently corrupted by lossy conversion; `wipe` has no callers.
- Backup is a checkpoint + raw copy after `wal_checkpoint(TRUNCATE)` without integrity verification, locking, rollback, or sidecar cleanup; restore checks only SQLite header + `vault_metadata` substring.
- No explicit file modes: DB, backups, and plaintext exports were observed `0644` under umask `022`.
- No transactions; expiry/rotate metadata can never be updated or cleared; delete has no confirmation/pre-backup.
- Release pipeline is unsigned/unattested; Actions pinned to tags (one `@master`); `setup-blood` runs a `raw/HEAD` installer; installer checksum is fail-open.

**DX & workflow:**

- No stdin secret input (contradicts the site); prompt capped at 4 KiB line; `set` takes the value as argv.
- `run` buffers all child output until exit, gives the child EOF on stdin, shells via `sh -c` for a single token, has no signal forwarding, injects **all** secrets into the child env, and does not mask child output; dry-run decrypts everything.
- Env/YAML export/import is lossy (quotes, `$`, `#`, newlines, `:`), metadata is dropped on import, and fixtures are not tested.
- Only `get --json` exists; errors are free-text; no per-command help (help `<cmd>` prints top-level); static completion; `--verbose` has no effect; global `--version` is scanned from any position; `vault version` means secret history.
- `set` resets type/tags unless flags repeat; no custom environments; no metadata-only edit; no doctor/status/quiet; no XDG config/env overrides; runtime migrations must travel with the binary.
- Site/README drift (stdin, sync tables, "twenty commands", 0600 intended, "locked by fixtures", `help [command]`, speed claim without benchmarks); site sound defaults on; `sharp` undeclared; no site CI.

**Market context that shapes priority:** hardcoded secret sprawl is accelerating with AI-assisted work (28.65M new hardcoded secrets in public GitHub commits in 2025; 3.2% leak rate in Claude Code-assisted commits vs 1.5% baseline; 24,008 unique secrets in MCP-related config files), and the 2026 consensus is brokered, scoped, expiring, human-approved access with **no secret values in model context**. Vault's current "any process under the same OS user can use the unlocked vault" model is the 1Password CLI vulnerability pattern. See full report §3–§4 for sources and dates.

### Architecture: deepening summary (details in full report §5)

Vocabulary: **module** (interface + implementation), **interface** (what callers must know), **depth** (1 = shallow/interface≈implementation, 5 = deep/small interface hides substantial behavior), **seam** (where an interface lives), **adapter** (concrete thing satisfying an interface), **leverage** (what callers get), **locality** (what maintainers get), **deletion test** (if deleted, does complexity reappear across callers?).

| Module | Depth now | Why / seam | Target |
|---|---|---|---|
| `vault.domain` | 4 | Pure rules/aliases; some dead surface | Keep; one validation truth |
| `vault.crypto` | 5 | Hides Argon2/nonce/envelope; Go golden vectors; `wipe`/`verify` unused | Envelope v2 + descriptor (SEC-05/06/08) |
| `vault.config` | 4 | Hides YAML/legacy/tilde; callers re-resolve paths | `ResolvedConfig` (ARC-03) |
| `vault.auth` policy/prompt | 4 | `PasswordPrompt` seam (`Live`/`Fixed`) | Add `Scripted`, modernize policy (SEC-07) |
| `vault.keychain` | **2** | 15 functions, no seam, 0 tests, `-A`, argv, Swift compile in cache | `SessionCache` port + hardened adapter (ARC-02, SEC-01–03) |
| `vault.store` | 3 | `sql.Db` seam; mixes SQL/JSON/time/migrations; no transactions | Transactions + semantics (DAT-01–03) |
| `vault.sqlite` | **2** | 79-line pass-through; backup/restore invariants not hidden | Merge into vault-file module (DAT-04/05) |
| `vault.ui` | 3 | Pure, but tuple args, no width, `render_secret` alters `--show` values | View structs + `RenderOptions` (ARC-05) |
| `vault.cli` parser/dispatch | **2** | High churn; `dispatch` seam untested; help/completion/version duplicated | Command table (DX-01), harness (ARC-06) |
| `vault.cli` commands | **2** | 19 handlers, 818 lines; path/unlock/validation/error preamble repeated | SecretRef/context (ARC-01), error mapping (ARC-04) |
| `vault.cli` transfer | **2** | Private, untested, lossy escaping, non-atomic import | Transfer module (DAT-06) |
| `vault` entry | 3 | Single composition root; usage errors after DB open; `lock`/`restore` open DB | Parse-before-open (DX-01), ledger (DAT-04) |
| Migrations runner | **2** | Re-runs every file, no ledger/checksums; tests assert file count | Ledger + checksums (DAT-04) |

**Deepening candidates D1–D12 → roadmap IDs**

| D | Candidate | Current → target depth | Dependencies | Risk | Effort | Roadmap IDs |
|---|---|---|---|---|---|---|
| D1 | Secret address + command context (`SecretRef`, `EnvRef`, `CommandContext`) | 2 → 4 | In-process + store | Low–Med | M | ARC-01 |
| D2 | Session/unlock policy + `SessionCache` seam (two adapters) | 2 → 4 | True external + fake | Med | M–L | ARC-02, SEC-01–04 |
| D3 | Store mutation transactions + secret semantics | 3 → 4 | Local-substitutable | Med–High | L | DAT-01–03 |
| D4 | Vault file module: backup/restore/migrations | 2 → 4 | Local-substitutable | High | L | DAT-04/05, SEC-11 |
| D5 | Transfer module: env/JSON/YAML import/export | 2 → 4 | In-process + tx | Med | M–L | DAT-06 |
| D6 | UI view structs + renderer contract | 3 → 4 | In-process | Low–Med | M | ARC-05, MEM-06 |
| D7 | Command table single source (parser/help/completion/version) | 2 → 4 | In-process | Med | M–L | DX-01, ARC-08 |
| D8 | `run` process supervisor seam (`run_child`) | 2 → 4 | True external + fake | Med–High | L | MEM-02–04 |
| D9 | Resolved config/paths module | 3 → 4 | Local-substitutable | Low | S–M | ARC-03, BLD-07 |
| D10 | Error taxonomy + CLI mapping (+ lint tightening) | 2 → 4 | In-process | Low–Med | M | ARC-04, SEC-12 |
| D11 | CLI dispatch acceptance harness | test-only | Local-substitutable + fakes | Low | M–L | ARC-06 |
| D12 | Keychain adapter hardening (fold into D2) | 2 → 3–4 | True external + fake process | Med | M | SEC-01–03, ARC-02 |

**Test strategy (every phase):** pure unit (domain/crypto/config/ui/transfer/errors) → store/interface on memory + temp SQLite → real-file SQLite (WAL, backup, restore, sidecars, modes, migrations) → CLI dispatch acceptance via the real `dispatch` seam under provided layers (`MemFs`/temp dir, `Clock.Fixed`, `Random.Fixed`, captured stdio, `Env.Fixed`, scripted prompt, fake process/signal) → Go-era fixture compatibility (hash-guarded, always copied) → property/fuzz (PR smoke seeds, nightly expansion) → security regression (sentinel-secret sweep, tamper matrix, permission/mode tests, grant deny-by-default) → smoke/release on each target (`scripts/smoke.sh` matrix, version assert, attestation verify, install/uninstall).

Rules: no implementation-coupled tests (migration counts, tuple layouts, fixed `/tmp` paths); capability guard enforces the documented needs table; shrink `blood-lint.json` allowlist as code is fixed; two-reviewer (or recorded external reviewer) rule for crypto/backup/restore/rekey/migration/grant/release-workflow changes.

### Unknowns that are spikes before design (see full report §3.8)

- U-01: does Blood `sql` 0.0.22 expose explicit transactions? (blocks DAT-01)
- U-02: SQLite Online Backup API / `VACUUM INTO` / `integrity_check` / `secure_delete` / FTS rebuild available? (blocks SEC-11/DAT-05)
- U-03/U-11: `write_atomic` mode/fsync + actual SQLite sidecar modes on Linux/macOS.
- U-04: SQLite version (WAL-reset fix needs ≥3.51.3 or backport) and `foreign_keys` pragma.
- U-05/U-08: `std.sys` inherited-stdio/signal APIs and test layers (`Process.Test`, `Signals.Test`, `Stdio.Capture`, `PasswordPrompt.Scripted`).
- U-06: `std.json` availability in 0.0.22 (else keep one shared codec).
- U-07/U-12: `/usr/bin/security` no-argv secret input, `-T` ACL feasibility under no-FFI, signing availability, audit budget.
- U-09/U-10: entry `.Db` cap derivation; site clean install with `sharp`.
- U-13: repo visibility for Sigstore transparency log.
- U-14: Blood reproducible-build/fuzz tooling.
---

## Release gates

Gates are fixed; dates are hypotheses for one experienced maintainer starting the week of 2026-12-28. If a gate is not met, the date moves; scope is not compressed to save the date.

| Gate | When | Required evidence (all true) | Unlocks |
|---|---|---|---|
| **G0 — Spikes** | End week 1 | U-01/U-02/U-03/U-05/U-07/U-11 answered in ADR/spike notes with go/no-go + fallback; harness skeleton in CI | D1–D12, SEC-05/11, MEM-02 design |
| **G1 — Launch gate** | End week 8 (after 0.1.3) | All P0 in 0.1.1–0.1.3 merged with acceptance tests green in CI; full `scripts/smoke.sh` matrix + fixture guard + sentinel sweep in CI; envelope v2 vectors/tamper + v1 fixture compatibility; backup/restore real-file/rollback/sidecar tests; 0600 permission tests on Linux + macOS under umask 022; `run` interactive/stdio/signal tests; export/import golden + round-trip tests; JSON schemas documented; docs-claims tests green; release attested + SBOM attached + installer fail-closed; **zero open P0 security/data-loss findings**; recorded external reviewer sign-off on crypto/backup diffs | Public launch, 0.2 work; "safe to try with real dev secrets" wording (still pre-alpha/unaudited) |
| **G2 — Daily-driver gate** | End week 14 (after 0.2.0) | linux-arm64 smoke in CI; Linux session cache with TTL; `passwd`/`rekey` e2e incl. failure injection; templates + workspace binding tested; encrypted bundle tamper tests; audit journal + `run --only/--timeout/--actor/--approve`; one package manager installs/uninstalls cleanly per supported target; signed + attested releases + notarized macOS; Blood 0.0.23 upgrade green with rollback note; benchmarks published; audit procured with scope doc; threat model/ASVS updated | 0.3 build-out, audit start, ecosystem docs |
| **G3 — Broker gate** | End week 26 (before any 0.3 non-preview) | Grant store scope/TTL/revocation/replay tests; stdio-only MCP broker with fixed tools (no `get_secret`, no sockets/`.Net`), deny-by-default matrix + prompt-injection/exfiltration suite green; approvals bound to exact params, consumed atomically; audit hash-chain verify; **independent security review completed with no unresolved High/Critical**, scope/findings/remediation published; 2+ active maintainers/reviewers; Scorecard ≥ 8; versioned docs + support policy | 0.3.0 non-preview, broker/skill distribution, "audited" claim only for reviewed scope |
| **G4 — Bet gate** | Per item, H2 2027+ | ADR with threat-model delta, user evidence, Blood capability proof, independent review of delta, kill criterion + rollback plan | SEC-18/19/20, DAT-13, BLD-08/11/12, SUP-13 |

---

## Phase 0.1.x — Trust and table stakes (weeks 1–8; target v0.1.1–v0.1.3)

**Goal:** make the vault safe to trust with real data, make the CLI behave like a normal Unix tool, and make every public claim true — before any launch or new surface.

| Sub-release | Target | Theme | Exit focus |
|---|---|---|---|
| **0.1.1** | Week 2 (~2027-01-09) | Stop the bleeding; tell the truth | Keychain/argv/Touch ID fixes; 0600 modes; installer/CI pinning; community + disclosure baseline; docs truth; threat model + compatibility policy |
| **0.1.2** | Week 5 (~2027-01-30) | Safe to trust with data | Envelope v2 + KDF descriptor + password policy; TTL sessions; verified reads; transactions; backup/restore/migrations module; explicit upgrade; D1/D2/D11; fixture guard |
| **0.1.3** | Week 8 (~2027-02-20) | CLI daily driver + script citizen | stdin/raw; run supervisor + `--only` + masking; transfer; per-command help/JSON/verbose/doctor/completions; error taxonomy; UI contracts; attestations + SBOM; full smoke CI |

### v0.1.1 deliverables (weeks 1–2)

| ID | Deliverable | Pri | Effort | Depends | Acceptance / verification |
|---|---|---|---|---|---|
| **SEC-01** | **Keychain ACL hardening & migration:** remove `-A`; per-binary `-T <absolute vault path>` ACL or signed helper's designated requirement; migrate legacy items with a clear message | P0 | M | U-07 | Fresh `init`/`unlock` creates items without `-A`; a different process/binary cannot read without ACL denial/prompt (automated macOS check or documented scripted test); `lock` makes next command require unlock; legacy item migration tested; `VAULT_NO_KEYCHAIN=1` bypass works |
| **SEC-02** | **No key material in argv:** stop `/usr/bin/security … -w <key>`; use helper reading via stdin/FD/interactive `security` if it avoids argv, or a signed Security.framework helper | P0 | S–M | U-07 | Fake-process test asserts no argument contains key bytes; manual `ps`/audit during set shows no key in argv; item value unchanged |
| **SEC-03** | **Touch ID helper integrity & honest claims:** no Swift compile/execute from `~/.cache/vault`; verify a signed/prebuilt helper's signature/hash. If ACL binding is impossible under no-FFI, label Touch ID "convenience unlock, not a security boundary", disable the helper, remove any biometric-encryption implication | P0 | M | SEC-01, U-07/U-12 | No execution from user-writable compiled cache; signature/hash verified before run; manual macOS success/failure/fallback test; README/help/site state honest claim; tests cover helper-disabled paths |
| **SEC-10** | **Owner-only permissions & umask:** `umask 077` at startup; explicit `0600` for DB, `-wal`/`-shm`/`-journal`, backups, exports, config, pre-restore, audit logs, temp; dirs `0700`; reject symlink/pre-existing destination attacks | P0 | M | U-03/U-11 | Automated `stat` mode tests under umask 022 on Linux + macOS for every file class; dirs `0700`; symlink target test rejected; no world/group-readable output |
| **SEC-13** | **Threat model v1 + ASVS 5.0.0-informed checklist + security policy:** `docs/threat-model.md` (assets, adversaries, scope, boundaries, assumptions); `docs/security-checklist.md` with evidence links/roadmap IDs; review each release | P0 | M | — | Document approved + linked from README/SECURITY; every checklist row has evidence link or open roadmap ID; out-of-scope explicit (root/kernel/hypervisor, memory forensics, compromised Blood toolchain, side channels) |
| **PRF-02** | **Compatibility & versioning policy:** five axes (schema, envelope, KDF descriptor, export/JSON/audit/grant formats, CLI SemVer); pre-1.0 rules: dual-read v1, no implicit migration, explicit upgrade only, additive tables keep schema v1 readable | P0 | S–M | — | `docs/compatibility.md` reviewed; fixture/upgrade tests reference it; matrix test labels each format version |
| **DX-07** | **Documentation-truth pass:** every README/site/help claim true or removed (stdin, "no sync tables", "twenty commands", 0600, "locked by fixtures", `help [command]`, `--verbose`, speed claim); pre-alpha warning prominent | P0 | S–M | — | Claims checklist with a test or removal in CI/docs; grep tests for removed claims; manual sign-off |
| **SUP-01** | **Installer fail-closed checksums:** abort if `SHA256SUMS` can't be fetched or has no matching entry; explicit `--insecure`/verified `VAULT_LOCAL_TARBALL` bypass only; verify before installing | P0 | S | — | Tests: missing sums → fail; tampered archive → fail; no entry → fail; `--insecure` warns + proceeds; docs updated |
| **SUP-02** | **Pin CI dependencies:** all Actions pinned to full commit SHA (replace tags and `aquasecurity/trivy-action@master`); `setup-blood` stops fetching/executing `tools/install/install.sh` from `raw/HEAD` — vendor or pin by commit + checksum; Dependabot for Actions | P0 | S | — | Guard test fails on non-SHA `uses:` or `raw/HEAD`; mutation test fails CI; Dependabot config present |
| **SUP-05** | **Protected release path:** release publish job in protected environment with required reviewer; CODEOWNERS on `.github/workflows`; restrict tag creation/publish; document runbook | P0 | S | — | Test branch/tag can't publish without approval; CODEOWNERS covers workflows; runbook matches workflow |
| **SUP-06** | **Vulnerability disclosure baseline:** enable GitHub private vulnerability reporting/advisories; `SECURITY.md` (supported versions: latest pre-1.0 only, scope, out-of-scope, best-effort response, contact); advisory/CVE process | P0 | S | — | SECURITY.md live; private report path verified with a test submission; README links; process documented |
| **SUP-12** | **Release communication:** release body from curated `CHANGELOG.md`; 0.x releases marked prerelease on GitHub until 1.0 or stated policy; add `Unreleased`; tag→version→binary assert | P0 | S | — | Dry-run release body matches CHANGELOG; prerelease flag true; CI fails on binary/package/tag version mismatch |
| **COM-01** | **Community health files & templates:** `SECURITY.md`, `CONTRIBUTING.md` (Blood install/build/test/docs/fixture rules), `CODE_OF_CONDUCT.md`, issue/PR templates, repo topics | P0 | S | — | Files exist and linked from README/site; topics present via API; templates valid |
| **COM-02** | **Repository security settings & canonical links:** enable secret scanning, push protection, non-provider pattern scanning, validity checks, Dependabot alerts/security updates; enable feedback path (Discussions or issues); canonical repo URLs (no redirect chains) | P0/P1 | S | — | Settings verified via API; README/site/installer/release links resolve without redirects; feedback link exists |
| **COM-06** | **License & monetization decision:** MIT stays; no per-seat/per-identity or SaaS; optional revenue = sponsorship, support/SLA, training, compliance-readiness docs, signed/convenience services (no server) | P1 | S | — | Decision recorded in `docs/adr/` or governance doc; LICENSE unchanged; no paid-feature promise in README |
| **COM-07** | **Website trust & accessibility defaults:** launch-page sound off by default (`soundEnabled=false`, correct aria/comment); remove "Fast native binary" until PRF-01; pre-alpha warning near install/quick-start | P1 | S | — | HTML/JS snapshot asserts sound off; landing copy test forbids unbenchmarked speed claim; keyboard/reduced-motion check |
| **BLD-04** | **Honest platform stance:** docs list prebuilt linux-x86_64 + darwin-arm64 (+ linux-arm64 when shipped); macOS Intel and Windows marked unsupported/experimental with build-from-source note; no future-support promise | P1 | S | — | Docs review; installer target matrix matches release artifacts |
| **BLD-10** | **Site build & CI:** declare `sharp` (or remove direct import); clean `npm ci && npm run check && npm run build`; add site CI workflow; single-source plan for duplicate docs (generate or drift-check) | P1 | S–M | — | Clean CI build on Linux; no optional-dep reliance; drift check or generated pages; site changes validated |
| **ARC-10** | **Fixture guard + Go-era compatibility CI (start):** checksum manifest for `testdata/vault-v1/`; CI fails on change; job copies fixtures to temp and runs read/search/diff/backup/restore/export through the real binary | P0 | S–M | — | Tamper test (1-byte change) fails CI; compatibility job green on `vault-go.db`, `legacy-sync.db`, `backup-go.db`, exports; fixtures never opened in place |
| **ARC-06** | **CLI dispatch acceptance harness (start; spans weeks 1–8):** helper providing memory/temp SQLite, `MemFs`/temp dir, `Clock.Fixed`, `Random.Fixed`, captured stdio, fixed env; first dispatch tests: help/version/completion no DB, project create, set/get masked, exit codes; full command matrix complete by 0.1.3 | P0 | M–L | U-08 | Tests call `dispatch`; fresh-HOME help/version create no config/DB; CI runs suite; checklist of commands/aliases/error classes complete before G1 |
| **DX-11** | **Safe onboarding copy:** README/help quick-start uses placeholders and `--stdin`/prompt, never a literal secret as argv; shows `init → project create → set → get` | P1 | S | — | Grep test forbids literal `sk_live_example`; quick-start runs in temp HOME; help avoids argv examples |

### v0.1.2 deliverables (weeks 3–5)

| ID | Deliverable | Pri | Effort | Depends | Acceptance / verification |
|---|---|---|---|---|---|
| **SEC-05** | **Envelope v2 with DEK/KEK + canonical AAD:** random 256-bit DEK wrapped by Argon2id-derived KEK (RFC 3394 or AES-256-GCM with purpose AAD); versioned header (`envelope_version`, `key_id`, `alg_id`, nonce, tag); length-prefixed canonical AAD binding vault_id, purpose, project_id, environment, key/secret_id, secret_version, envelope_version, schema_version; dual-read v1; explicit migration only | P0 | L | SEC-06, U-01 | Known-answer v2 vectors; tamper matrix fails closed (nonce/ct/tag bit flips, truncation, wrong key_id, wrong AAD field, cross-row/env/version swap, v1/v2 confusion, non-canonical base64, no partial plaintext); v1 fixtures still decrypt/search/export; migration re-encrypts every secret/version + verifies sample; row-swap test fails |
| **SEC-06** | **KDF descriptor + calibration:** store `kdf_id`, Argon2 version, `m_kib`, `t`, `p`, `salt_len`, `tag_len`, `calibrated_at`; existing vaults unlock via descriptor (v1 values default); calibration target ~0.5–1.0 s on Linux x86_64 + macOS arm64; benchmark p=1 vs p=4; keep 64 MiB/t=3/p=4 floor unless data justifies | P0 | M | — | RFC 9106 Argon2id test vector passes; descriptor round-trips; legacy vault unlocks; benchmark report committed; changing descriptor triggers re-wrap, not data loss |
| **SEC-07** | **Master password policy modernization:** new vaults min 15 chars (single factor), allow ≥64/spaces/Unicode, remove composition rules, bundled offline common/breached screening (no network), passphrase guidance; existing vaults grandfathered until `passwd` | P0 | M | — | 14-char rejected; 15-char passphrase without symbols accepted; spaces/Unicode accepted; common/breached sample rejected; no composition requirement; old vault unlocks unchanged |
| **SEC-08** | **Verified reads & strict encoding:** decrypt fails closed on GCM failure; checksum verified where retained or removed/deprecated as security control; invalid UTF-8 → typed error (no `into_str_lossy`); version listing never decrypts | P0 | S–M | — | Tamper tests fail with distinct error; non-UTF-8 round-trip behavior documented/tested; instrumented decrypt counter zero for metadata paths; checksum mismatch test |
| **SEC-04** | **Session policy & TTL:** cache only a random session key (or wrapped DEK), not derived master; `created_at`/`expires_at`/`last_used_at`; defaults idle 15–30 min, overall 8–12 h (configurable); clear on `lock`, sleep/screen lock where available; master not cached by default (`--remember-master` opt-in + warning) | P0 | M | D2/U-08 | Clock tests: expired idle/overall rejected, active accepted, lock clears; `init` no longer caches master by default; `--remember-master` warns; legacy session items cleared/migrated; env switches honored |
| **SEC-11** | **Backup/restore integrity & concurrency safety:** snapshot via Online Backup API/`VACUUM INTO` if available else exclusive lock + checkpoint + copy; `PRAGMA integrity_check` on backup; temp `0600` + fsync + atomic rename; restore closes/avoids open handles, verifies integrity + unlock/list, rolls back on failure, removes/handles sidecars, keeps `.pre-restore` `0600`; `secure_delete` enabled; verify SQLite ≥ 3.51.3 or backport | P0 | L | SEC-10, D4, U-02/U-04 | Concurrent-writer backup consistent; integrity failure surfaces distinct error and never "success"; crash injection between temp/rename keeps old DB; corrupt/truncated/wrong-magic restore leaves original usable; stale `-wal`/`-shm`/`-journal` removed/reconciled with real sidecars; modes `0600`; deleted-value raw scan clean after `secure_delete`+VACUUM |
| **SEC-12** | **Error/log redaction & sentinel tests:** unique sentinel injected into wrong-password, missing-project, corrupt-vault, invalid-YAML, import/export failure, run start-failure, JSON error paths; assert absent from stdout/stderr/JSON/log/audit; no raw SQL bind dumps | P0 | S–M | ARC-04 partial | Sentinel sweep green; errors carry `vault: ` prefix, exit code, error code; no secret in any captured stream |
| **DAT-01** | **Store mutation transactions:** one transaction per mutation (create/update/rotate/delete secret, project create/delete, import batch, migration step); rollback on any failure; explicit version cleanup or tested FK cascade; verify `foreign_keys` pragma | P0 | L | U-01, D3 | Failure-injection between statements leaves no partial secret/version/project; commits atomic; cascade test asserts version cleanup; concurrent reader sees old/new only; fixtures pass |
| **DAT-02** | **Lifecycle metadata semantics & editing:** `update_secret` applies/clears expiry/rotate; `rotate_secret` can advance/clear; `vault meta <ref> --type/--tags/--expires-in/--rotate-after/--notes/--clear-expires/--clear-rotate`; `set` preserves metadata unless flags change it (no silent reset to generic/empty) | P0 | M | DAT-01, D3 | New expiry updates existing secret; clear works; rotate advances/clears; type/tags preserved unless changed; `meta` edits without a value; dashboard counts change with clock |
| **DAT-03** | **Metadata-only paths (no decrypt):** `secret_exists`, `list_secret_versions_metadata`; `set` existence check, `version` history, `show` counts, `search` never decrypt; batch reads only where values needed | P0 | S–M | D3 | Instrumented crypto counter shows zero decrypts for existence/version/show/search; version output metadata-only; existing vs new set paths tested |
| **DAT-04** | **Migration ledger + parse-before-open + no DB side effects:** `schema_migrations` ledger with checksum + ordered application; refuse changed applied migration; validate command/usage/config before opening/creating/migrating; `lock`, `restore`, `--version`, `--help`, `completion` never create/migrate/open DB | P0 | M | D4/D7 partial | Fresh HOME + read-only dir: usage errors exit 2 with no file; `lock` creates no DB; `restore` has dedicated open-free branch; tampered migration fails; re-run applies zero; fixtures open with baseline |
| **DAT-05** | **Vault file module (D4):** merge backup/restore/migrations/schema/health into one deep module with typed reports; move `apply_migrations` + `.Fs` out of `vault.store`; remove unused deps/caps; migration directory resolution lives here | P0 | L | DAT-04, SEC-11 | Real temp-dir SQLite tests for all module functions; store has no file I/O; reports contain counts/versions not secrets; `scripts/smoke.sh` passes |
| **PRF-03** | **Explicit `vault upgrade`:** `--check` reports pending schema/envelope/KDF migrations, changes nothing; `--apply` takes verified backup, migrates atomically, unlocks + decrypts samples, rolls back on failure, prints report; never auto-runs on open | P0 | M | SEC-05, SEC-11, DAT-04 | v1 fixture copy: `--check` shows pending/no changes; `--apply` → v2 vault decrypts/searches, v1 backup still opens; injected failure leaves original; output `0600` |
| **PRF-04** | **Compatibility matrix tests:** publish/automate schema/envelope/KDF/export/upgrade matrix on fixture copies + a v1→v2 migration test vault | P0 | S–M | PRF-02, ARC-10 | Matrix report committed; test vault passes upgrade + fixture read/search/export; matrix referenced in `docs/compatibility.md` |
| **ARC-01** | **D1 secret address + command context module:** typed `SecretRef`/`EnvRef`/`CommandContext`; path grammar, alias normalization, validation single source, existence checks, typed errors; handlers receive resolved refs; trim project names; unify empty-value validation | P0 | M | — | Table tests for refs/aliases/missing/trimmed/invalid; handler tests via harness; exit codes 2 vs 1 preserved |
| **ARC-02** | **D2 session policy + `SessionCache` seam:** port (`load_session`, `store_session`, `clear_session`, `load_master`, `store_master`, `forget_master`, `biometric_confirm`) with in-memory adapter + hardened macOS adapter; one deep session module (`unlock_session`, `init_session`, `register_session`, `lock_session`, `unlock_command`); `PasswordPrompt.Scripted`; TTL/idle and ordering in module | P0 | M–L | U-08 | In-memory adapter tests for every unlock path; env switches; `lock` no DB; manual macOS flow; legacy item compatibility |
| **ARC-07** | **Test hygiene:** remove migration-count assertions, tuple-layout renderer tests, fixed `/tmp/vault-blood-fixture.db`, `Random.Live`; unique temp dirs; parallel-safe; assert behavior | P1 | S–M | — | Tests pass parallel/repeated; no fixed `/tmp` fixture path; grep review; behavior assertions for migrations |
| **ARC-08** | **Cleanup & single sources:** remove unused deps/caps (`vault.sqlite`→`vault.store`, `vault.cli`→`vault.crypto`, `vault.ui`→`vault.domain`, unused `.Tty`/`.Scheduler`/`.Stdio`), dead code (`handle_list` unused result, `tags_text`, empty `if !mask`), duplicate version constants; trim/validate project names; guard enforces documented capability table | P1 | S–M | ARC-03, DX-01 partial | Guard fails on unused/mismatched caps; grep checks; version one constant; project names trimmed; lint allowlist reduced |
| **MEM-05** | **Memory hygiene & process hardening:** `wipe` on every owned password/key/plaintext mutable buffer in decrypt/export/run paths; fewer clones; mutable buffers as long as possible; disable core dumps at startup (`setrlimit(RLIMIT_CORE, 0)` or platform equivalent); optional `mlock`; document swap/FDE reliance and limits | P1 | M | U-05 | Buffer-zero test/counter; core-dump limit verified on Linux/macOS; docs state limits honestly; no plaintext retained where API permits |
| *(spikes)* | **Close G0 spikes** U-01..U-05, U-07/U-08/U-11 in ADR/spike notes with go/no-go + fallback | P0 | S–M | — | Each answered with reproducible check or fallback design linked from relevant roadmap ID |

### v0.1.3 deliverables (weeks 5–8)

| ID | Deliverable | Pri | Effort | Depends | Acceptance / verification |
|---|---|---|---|---|---|
| **MEM-01** | **Safe secret inputs:** `set --stdin`, `--value-fd N`, `--value-file PATH`; `import --stdin`; `rotate --value-file/--stdin`; multiline prompt up to 1 MiB (not 4 KiB); **remove positional secret value** (usage error with guidance); never auto-read passwords from pipes | P0 | M | — | PTY/pipe tests: multiline, quotes, `$`, `#`, Unicode, 1 MiB round-trip; positional rejected exit 2 with guidance; prompt accepts long input; no value in argv/history; docs updated |
| **MEM-02** | **`run` process supervisor (D8):** inherited stdin/stdout/stderr where Blood exposes it; direct exec for explicit argv; shell only for single command string with documented quoting; signal forwarding; exact exit code or `128+signal`; stream output; `run_child` seam with fake adapter | P0 | L | U-05 | Fake-process tests: argv with spaces/quotes preserved, direct vs shell, env override, signal forwarding, exit 0/1/2/signal, start failure; PTY: child `read` gets input, output streams < 300 ms, Ctrl-C forwards |
| **MEM-03** | **`run` least privilege:** `--only KEY…`; filter inherited `VAULT_*`; deterministic env override replacing duplicate inherited keys; `--dry-run` metadata-only (zero decrypt); unknown key error before spawn | P0 | M | MEM-02, DAT-03 | `--only` child env contains only requested secrets + filtered inherited env; collisions replace parent; `VAULT_*` absent; dry-run zero decrypt calls; unknown key exits 1 before spawn |
| **MEM-04** | **Child output masking:** `--mask-output` default on when stdout is a TTY (documented rule when piped); streams and redacts managed secret values without full buffering; `--no-masking`; document binary/interactive limits | P1 | M | MEM-02 | PTY: child `echo $KEY` masked by default; `--no-masking` exact; piped behavior per docs; large output streams; documented caveats |
| **MEM-06** | **Raw output path:** `vault get <ref> --raw` writes exact secret bytes to stdout (no color/sanitization/trailing decoration); `get --show` documented for humans; JSON escapes value properly; scripts use `--raw` | P0 | S–M | D6 | Sentinel values with newline/tab/ESC/quotes/Unicode byte-exact via `--raw`; no ANSI in raw; `--raw` + `--json` is usage error; tests |
| **MEM-07** | **Sentinel-secret sweep as CI gate:** unique sentinel tracked through every command, alias, error path, verbose, JSON, import/export, run dry-run/start failure, audit, doctor, completion helper; assert no sentinel in output | P0 | S–M | ARC-06 | Sweep enumerates commands and fails on any leak; failure output redacts sentinel; nightly + PR |
| **DAT-06** | **Transfer module (D5):** escaping/quoting for env/JSON/YAML; metadata round-trip (`--include-meta` import); atomic import via transaction; honest `--skip-errors` counts; malformed env lines rejected or counted; RFC3339 via `std.time` (timezone-aware); export `0600`; move JSON helpers out of store | P0 | L | DAT-01, U-06 | Golden tests vs `testdata/vault-v1/exports/*`; round-trip properties for quotes/newlines/`$`/`#`/`=`/`:`/Unicode/1 MiB; invalid file writes nothing without `--skip-errors`; YAML with `: `, `#`, leading `-` round-trips; timezone test; metadata survives |
| **DAT-07** | **Destructive-action guards:** TTY confirmation for `delete` and `project delete`; require `--yes/-y` in non-TTY/scripts; optional `--backup` pre-action snapshot (`0600`); `restore` keeps `--force` + later `--dry-run`; document cascade loss of versions | P0 | S | — | PTY prompt honored; non-TTY without `--yes` exits 2, deletes nothing; `--yes` deletes; `--backup` snapshot opens with deleted item; smoke updated |
| **DX-01** | **Command table single source (D7):** declarative table generates dispatch/validation, per-command help (`vault help <cmd>`, `<cmd> --help`), completion scripts (commands, aliases, options), single version constant; parse/validate full CLI before config/DB open; global flags only in global position; `vault get … --version` is usage error | P0 | M–L | ARC-03 | Parser matrix for every command/alias/option/global position/`--`; help for every command exits 0 and lists flags; unknown option exits 2 with no DB/config; completion has aliases/flags; `--version` equals package/tag |
| **DX-02** | **`--json` everywhere + structured errors:** `--json` on `list`, `search`, `show`, `diff`, `version`/`history`, `doctor`, `backup`, `restore`, `run --dry-run`; documented versioned envelope; errors `{"ok":false,"error":{"code","message","hint"}}` with same exit codes; masking default; schemas in `docs/reference/json.md` | P0 | M | DX-01, ARC-04 | Schema snapshot per command; `search --json` works; JSON error object for usage/runtime/auth/not-found; no secret in masked JSON unless `--show`; schemas documented + `jq` example |
| **DX-03** | **`--verbose`/`--quiet`:** verbose prints resolved config/DB/migration paths, schema/envelope/KDF versions, keychain/session state (no keys), timing, migration counts; `-q/--quiet` suppresses non-error output; consistent with JSON/color | P0 | S–M | ARC-03, ARC-04 | Verbose/quiet contain no sentinel/key material; quiet errors only; verbose JSON adds diagnostic object with no secrets |
| **DX-04** | **`vault doctor`/`status` + `history` alias:** config/path checks, DB mode, integrity check, migration ledger, schema/envelope/KDF version, backup age/last path, keychain/Touch ID availability, session state, lock state; `--json`; exit 0 healthy/1 unhealthy; no secrets; `history` alias for version history; help explains `vault version` naming | P1 | M | DX-01, DX-03, DAT-04 | Matrix: initialized/uninitialized/locked/legacy/no-keychain/corrupt-db/bad-mode; no sentinel output; JSON schema; alias works |
| **DX-05** | **Dynamic completions + helper:** generated scripts call hidden `vault __complete`; completes commands/flags; project/env/key names only when metadata readable with valid session; never prompts/unlocks; static commands/options when locked; package install paths documented | P1 | S–M | DX-01 | Four-shell tests; helper never triggers prompt/biometric; locked returns static; after unlock completes `vault set app/dev/<TAB>`; no secret values emitted |
| **DX-06** | **Global flags & accessible output:** `--no-input` (fail on any prompt), `--quiet`, `--color auto/always/never`/`--no-color` (verify), plain/ASCII mode (no Unicode-only meaning), width-aware layouts, `TERM=dumb` disables color, `NO_COLOR`; documented exits | P1 | S–M | ARC-05 | PTY/non-TTY tests for `--no-input`, color off under `NO_COLOR`/non-TTY, ASCII mode has no non-ASCII symbols; width tests; help documents globals |
| **ARC-03** | **D9 resolved config/paths:** `ResolvedConfig { primary_path, backup_path, config_path, migrations_dir, backup_file_name }` resolved once; validate_local_only returns resolved paths/typed error; handlers use resolved paths; additive XDG + `VAULT_CONFIG` support (BLD-07) | P1 | S–M | — | Config tests defaults/legacy/nested/local/backup/tilde; CLI backup/restore tests; migration lookup with `XDG_DATA_HOME`; legacy precedence preserved |
| **ARC-04** | **D10 error taxonomy/mapping + lint tightening:** `CliError` variants with message + exit code (`Usage` 2, runtime 1) + stable `code`; typed mappings for weak/mismatch password, missing config, schema too new, corrupt vault; remove catch-alls; shrink `blood-lint.json` allowlist | P1 | M | — | Mapping table tests; typed messages; JSON codes; sentinel sweep across error paths; lint passes with tightened rules |
| **ARC-05** | **D6 UI view structs + renderer contract:** named view structs + `RenderOptions { color, width, plain }`; `strip_sgr`; width/truncation; sanitize metadata but preserve revealed value bytes on `--raw`; consistent render_error/success; pure UI (`caps: []`) | P1 | M | — | Renderer tests per view struct; `strip_sgr(colored)==plain`; sanitizer sweep; revealed-value fidelity; no raw `✓` outside UI |
| **SUP-03** | **Attestations, SBOM, verification docs:** `actions/attest` for archives + SBOM (`id-token: write`, `attestations: write`, `contents: read`); attach CycloneDX SBOM to every release incl. Blood version/`package.lock` digest; document `gh attestation verify`; note public vs private transparency-log limitation | P1 | M | SUP-02, SUP-12 | CI `gh attestation verify` passes for each archive/SBOM; SBOM attached/non-empty; docs verification commands; mutated artifact fails verify |
| **ARC-06** | **CLI dispatch acceptance harness (finish):** full command/alias/error-class matrix through `dispatch`; coverage checklist checked at gate | P0 | M–L | — | Every command/alias/error class has a dispatch test; checklist in `docs/testing.md`; CI runs it |
| **SUP-09** | **CI hardening:** full `scripts/smoke.sh` matrix (Linux + macOS), fixture guard, sentinel sweep, version assert, nightly generated-input smoke, gitleaks, SBOM on changed deps, retention policy | P0 | S–M | — | Required checks include smoke/fixtures/acceptance; nightly job runs; release fails on version mismatch; branch protection uses them |
| **G1 review** | **Launch gate review:** checklist evidence for all G1 criteria, open-finding review, external reviewer sign-off on crypto/backup diffs, go/no-go | P0 | S | all above | Signed gate checklist; zero open P0; launch scheduled only after it |

---

## Phase 0.2 — Automation, platform parity, interoperability (weeks 9–14; target v0.2.0)

**Theme:** dependable daily driver for solo developers — installable, cross-platform within Blood's real support, scriptable with stable JSON/templates/workspace binding, safe for automation, able to change the master password, and auditable. Start the independent review.

| ID | Deliverable | Pri | Effort | Depends | Acceptance / verification |
|---|---|---|---|---|---|
| **BLD-01** | **linux-arm64 release + installer:** add target to release matrix, installer target check, smoke on ARM64 (native runner or QEMU), docs/matrix update | P1 | S–M | — | Release has linux-x64, linux-arm64, darwin-arm64; smoke passes on linux-arm64; installer selects correct archive; checksums cover all |
| **BLD-02** | **Linux session cache parity:** Secret Service/libsecret (or systemd-creds) adapter behind `SessionCache`, TTL/random-session policy, signed/prebuilt helper if needed, password fallback, headless detection | P1 | M–L | SEC-04/D2 | Linux caches random TTL session key where available; subsequent commands use it; expires/clears; headless fallback clear; fake Secret Service adapter tests; manual Linux check documented |
| **MEM-08** | **Explicit non-TTY/headless auth:** `--password-fd N`, `--password-file` (0600 check), short-lived session/grant token file with TTL/revoke; never implicit stdin prompt; works in CI without TTY | P1 | M–L | SEC-04, D2 | Headless script reads password via FD, gets TTL session, runs `get`/`run`, fails after TTL, revoke works; bare pipe not consumed as password; token file 0600; no secret in logs |
| **SEC-09** | **Master-password change + full rekey:** `vault passwd` verifies old password, re-wraps DEK under new password/KDF (cheap; ciphertext unchanged), refreshes auth metadata, invalidates cached Keychain items; `vault rekey` generates new DEK/key_id, re-encrypts all values/versions in a transaction, verifies sample decrypts, pre-backup, rollback; docs on old backups | P1 | L | SEC-05/06, DAT-01, SEC-11 | `passwd`: old fails, new decrypts all fixtures, ciphertext unchanged, wrapped DEK changed; `rekey`: key_id + ciphertexts change, all decrypt, old backup still needs old password (documented), failure injection preserves original, 0600 backup, doctor shows key_id |
| **DAT-08** | **Backup UX:** `vault backup --verify` (open, integrity check, sample unlock/list if password supplied), `vault restore --dry-run` (no write), optional `--keep N` retention for the default backup file only (verify before delete, dry-run first), doctor backup age/size | P1 | S–M | SEC-11, DX-04 | Verify success/failure cases; restore dry-run leaves DB untouched; retention keeps exactly N newest with fixed clock and refuses if verification fails; doctor warns stale backup; JSON report |
| **DAT-09** | **Encrypted offline bundle v1:** `vault export --bundle FILE` (passphrase Argon2id KEK + DEK + AES-256-GCM v2 envelope, versioned header/AAD, metadata, optional versions, `0600`, no plaintext temp) and `vault import --bundle`; explicitly "offline handoff, not sync" | P1 | M–L | SEC-05, SEC-07 | Round-trip projects/envs/secrets/metadata across vaults; wrong passphrase fails closed; tamper matrix on header/ciphertext/AAD; no plaintext temp; `0600`; docs say not team sync; fixtures unaffected |
| **DAT-14** | **Rotation & staleness UX:** type-aware generators (`--profile api_key/password/hex/base64`, charset/prefix/length), `rotate --expires-in/--rotate-after` (+ clear), `rotate --all-due --dry-run` then run, `show --json` overdue/soon counts matching clock, `rotate --stale 90d`, reason/notes | P1 | M | DAT-02, DX-02 | Generator profiles match documented fixture formats; rotate updates dates so dashboard counts drop; overdue JSON matches fixed-clock tests; `--all-due` dry-run lists only due; no provider rotation claim |
| **DAT-10** | **Ecosystem interop:** offline importers for 1Password/Bitwarden exports (CSV/JSON, synthetic fixture tests), machine-readable provider manifest/export for fnox/SecretSpec + docs; **no network calls** | P2 | M | DAT-06 | Synthetic fixtures import with metadata/warnings; manifest validates against documented schema; fnox/SecretSpec examples documented; no network dependency added |
| **DX-08** | **Workspace binding `.vault.toml` + `vault link`:** commitable file (project, environment, optional default command, optional `allowed_keys`; no secrets); infer project/env for run/get/set; precedence flags > env > `.vault.toml` > defaults; nested repos nearest file | P1 | M | ARC-01, DX-01, MEM-03 | Temp-repo tests: link writes valid TOML; `vault run -- npm test` uses linked project/env + allowed_keys; invalid file clear error; no secret values in file; overrides work |
| **DX-09** | **Opt-in shell integration:** `vault env`/direnv snippet with safe quoting; prompt lock/session indicator helper; optional `vault shell` subshell; never auto-enabled; docs warn env vars are readable by same-user processes | P2 | S–M | MEM-01, SEC-04 | Generated snippet passes `sh -n` with sentinel quotes/newlines; `vault shell` cleans up; no rc auto-edit; tests |
| **AGT-01** | **Local audit journal + `vault audit`:** append-only JSONL `0600` recording timestamp, actor label, action/command name, project/env/key **names**, exit status, approval outcome, grant id, schema version, hash-chain link; **never values or raw argv**; `vault audit` viewer (`--json`/`--tail`/filter); local-only, not tamper-proof; config disable | P1 | M | DX-02, ARC-04 | Sentinel sweep finds no secret/argv in journal; mode `0600`; hash-chain verify test; retention cap; mutations + run emit records; JSON schema; disable works |
| **AGT-02** | **`run` actor/timeout/approval:** `--actor <label>`, `--timeout` (terminate child, documented code), `--approve` (Touch ID/password per run bound to exact project/env/keys/command hash, consumed atomically); outcomes in audit | P1 | M | MEM-02/03, AGT-01, SEC-04 | Timeout kills child and records; approval denied → no secrets/child not started; approved runs once and audit records hash; approval for different action fails; fake approver + manual Touch ID test |
| **SEC-14** | **Metadata/FTS confidentiality ADR + documentation:** declare metadata non-secret (or change policy); evaluate sensitive-tag exclusion/FTS scope/SQLCipher feasibility under Blood; document what DB/backups reveal; near-term: document + optional sensitive-tag exclusion, no SQLCipher now | P2 | M | — | ADR accepted; README/security model disclose plaintext metadata/FTS/checksums + WAL/backup implications; optional sensitive-tag exclusion tested if implemented; no "everything encrypted" claim |
| **SEC-15** | **Metadata hygiene & maintenance policy:** `PRAGMA secure_delete=ON`; `PRAGMA quick_check` on open/doctor; checkpoint/VACUUM/FTS integrity-check/optimize/rebuild procedures; verify SQLite ≥ 3.51.3 or backport surfaced by doctor | P2 | S–M | DAT-05 | Raw-byte scan: deleted value/key absent after secure_delete+VACUUM; FTS integrity-check passes; doctor reports SQLite version; maintenance documented |
| **OBS-02** | **`vault maintenance` command:** integrity checks, checkpoint, optional VACUUM/secure-delete cleanup, FTS integrity-check/optimize/rebuild; `--dry-run` for destructive rebuilds; sizes; `--json`; no secrets | P2 | S–M | SEC-15, DAT-05 | Fixture copy: corrupt FTS rebuilt and search works; dry-run changes nothing; vacuum reduces size; report JSON; modes preserved |
| **SEC-17** | **Independent audit scoping & procurement:** scope (envelope v2/AAD, KDF, Keychain/Touch ID, backup/restore, permissions, memory, parsers/export, grant/broker design), RFP/vendor, budget, timeline aligned to G3; publish scope doc | P1 | M | SEC-13, SEC-14 | Scope doc approved; vendor/contract or credible plan committed; schedule stated; budget tracked |
| **ARC-09** | **Property/fuzz test harness:** generated-input tests for envelope/base64 decoder, import/export parsers, arg/path parser, option parser, migration filenames/SQL loader, keychain argument builder; PR smoke seeds + nightly longer campaign; crash corpus tracked; no network | P1 | M–L | U-14 | PR smoke fast; nightly expanded; any crash/timeout fails; corpus artifacts kept; malformed input never panics |
| **PRF-01** | **Benchmarks & public performance page:** script for startup, `--help`, KDF/unlock (both targets), get/set, FTS search, 1 MiB value, run overhead, backup/restore, archive/binary size; medians/IQR + hardware/method; publish `/performance`; landing links numbers or drops "fast" claim | P1 | M | — | Reproducible script + committed report; CI reports regressions; landing copy links numbers or removes speed claim |
| **BLD-05** | **Blood 0.0.23 upgrade + cadence:** bump `workspace.blood`/`package.lock`, handle cache/path breaking changes, run full check/lint/test/fixtures/smoke/build on all targets; non-blocking next-stable CI job; rollback doc; rehearse 0.0.24 `blood rewrite --to` | P1 | S–M | BLD-01 | Pinned 0.0.23 green on all targets; next-stable job visible; 0.0.24 exercise documented; installer/toolchain verification updated |
| **BLD-06** | **Package managers:** Homebrew tap, AUR PKGBUILD, apt/rpm or nix (pick 2 of 3 Linux options), install completions/man pages/docs; uninstall documented; clean-container tests; signed artifacts only | P1/P2 | M–L | BLD-01, BLD-09, SUP-04 | `brew install` + one Linux manager install working `vault` with completions; uninstall clean; package smoke; docs updated |
| **BLD-07** | **Embedded/verified migrations + XDG/env config:** embed migrations or hash-verify manifest so binary-only install works; `XDG_CONFIG_HOME`/`XDG_DATA_HOME`/`VAULT_CONFIG`/`VAULT_MIGRATIONS_DIR` with documented precedence; legacy paths honored | P1 | M | ARC-03, DAT-05 | Empty-dir binary runs; XDG/env overrides honored; legacy default still works; tests |
| **BLD-09** | **macOS signing & notarization:** Developer ID sign `vault` + any helper; notarize/staple; Gatekeeper-quarantined install works; document verification | P1 | M | — | `spctl`/Gatekeeper accepts downloaded archive on clean macOS; helper signed/hardened if present; docs show verification; credentials protected |
| **SUP-04** | **Signed checksums/artifacts:** sign `SHA256SUMS` (and/or archives) via Sigstore keyless or offline minisign; publish key/signing identity + verify commands; installer verifies when present | P1 | M | SUP-03 | Signature verifies via documented command; tampered sums fail; installer integrates or prints verify step; key rotation/backup documented |
| **SUP-07** | **OpenSSF Scorecard + branch protection:** Scorecard workflow; required checks; review requirement; read-only default permissions; CODEOWNERS coverage | P1 | S | SUP-02/05 | Scorecard report ≥ 7; branch protection requires CI + review; permissions audit minimal |
| **SUP-10** | **Toolchain/dependency integrity:** verify Blood toolchain download hash/signature; record `package.lock` digest in build manifest/SBOM; CI fails on drift; pin `setup-blood` installer commit/checksum | P1 | S | SUP-02 | Manifest contains toolchain version + digest + lock digest; tampered lock fails; SBOM lists packages |
| **SUP-11** | **Dependency vulnerability gate:** Dependabot for Actions/site deps; Trivy/OSV-style scan on PR + nightly; lockfile change review; triage runbook | P1 | S–M | — | Dependency-changing PR triggers scan; critical/high alerts block release or documented exception; nightly report |
| **SUP-08** | **Reproducible-build experiment:** two independent CI builds compare archive + binary hashes; deterministic tar metadata; if not bit-identical, publish diffs/toolchain/recipe honestly | P2 | M | BLD-05 | Report published; build manifest has toolchain/runner version; same-input builds compared; no "reproducible" claim unless proven |
| **DX-10** | **Docs/accessibility program (start):** man pages generated from command table; versioned docs (e.g., `/docs/0.2/`); plain/ASCII review; width tests; screen-reader check of TUI; reduced-motion on site; docs single-source | P2 | M | DX-01 | Man pages build for all commands; version dirs/selector; accessibility checklist completed with findings fixed/tracked; no duplicated docs drift |
| **OBS-01** | **Redacted diagnostics bundle:** `vault doctor --bundle FILE` creates local `0600` archive with versions, paths, permissions, integrity check, migration state, sanitized config, recent audit metadata (no key names by default); explicit user action only; sentinel-tested | P2 | S | DX-04, AGT-01 | Bundle contains no secret/key/sentinel/raw argv; generated only on explicit command; documented content list; mode 0600 |
| **OBS-03** | **Local aggregate stats (optional):** `vault stats --json` counts (projects, envs, secrets, versions, stale/expiring, backup age) from metadata only; no telemetry/values | P3 | S | DX-02 | JSON counts match fixture/clock tests; zero decrypts; docs list fields |
| **COM-03** | **Launch readiness & launch:** G1 checklist complete; launch to developer/privacy/local-first/Blood communities; honest pre-alpha framing; no paid promotion; measure via GitHub release/downloads + issue labels | P1 | S | G1 | G1 signed; post links verification + limitations; issues triaged within a week; no unverified claims |
| **COM-04** | **Maintainer scale-up & governance:** recruit second maintainer/reviewer; CODEOWNERS; weekly review; ADR/RFC process in `docs/adr/`; release-manager runbook; decision rights documented | P1 | M | — | ≥ 2 named reviewers with merge rights; ADR template live; first ADR accepted; second person can cut a release from runbook |
| **COM-05** | **Versioned docs, support & cadence policy:** support windows, release cadence, deprecation policy, changelog/versioned docs, issue SLA best-effort | P2 | S–M | DX-10 | `SUPPORT.md`/governance docs published; docs version directory; release notes follow policy; deprecation timeline for pre-1.0 changes |
---

## Phase 0.3 — Agent-safe brokering, team-adjacent handoff, ecosystem (weeks 15–26; target v0.3.0 after G3)

**Theme:** open the trust boundary deliberately. Agents and automation use secrets without values ever entering model context, via scoped grants, explicit approval, audit, and a stdio-only broker. Team-adjacent work stays offline (bundles, guard, profiles) and never becomes sync. **Starts after G2 (audit procured); non-preview broker only after G3 (independent review closed).**

| ID | Deliverable | Pri | Effort | Depends | Acceptance / verification |
|---|---|---|---|---|---|
| **AGT-03** | **Scoped grant store + `vault grant`:** additive tables (invisible to older binaries; schema v1 stays readable) with grant id, label, scope (project/env/key globs), allowed ops (run, metadata read, maybe write), TTL, max uses, created_by/at, expires/revoked, hashed token (random 256-bit shown once); `grant create/list/revoke`; lock revokes ephemeral grants | P0 | L | SEC-04, DAT-04, ARC-06 | Expired/revoked/wrong-scope/wrong-op deny; correct scope allows; schema v1 fixtures still open untouched; token stored only as hash; TTL/max-uses enforced with fixed clock; lock revokes ephemeral; audit records |
| **AGT-04** | **Stdio-only MCP broker (separate binary/package, no `.Net`, no listening sockets):** fixed tools `vault_list_projects`, `vault_list_environments`, `vault_describe_keys` (metadata only), `vault_run` (allowlisted command + allowlisted env injection bound to grant scope), `vault_request_approval`; **no get_secret/value-returning tool**; schemas pinned; rate limits; deny-by-default; audit every call; preview until review | P0 | XL | AGT-03, AGT-05, AGT-08, SEC-16 (non-preview) | Protocol tests: tool list has no value tool; unknown value call fails; scope mismatch/parameter tampering denies; no socket opened; every call audited; malformed JSON-RPC survives; `vault_run` injects only scope-permitted env; review sign-off linked for non-preview |
| **AGT-05** | **Approval UX & anti-fatigue:** approval bound to exact action + parameters + grant id, consumed atomically; "allow this exact scope for TTL" creates an explicit grant; deny path audited; one shared approval module for CLI + broker | P1 | M | AGT-02, AGT-03 | Replay test: same approval cannot authorize two runs; concurrent requests consume once; changed param needs new approval; denial recorded; granted scope expires; text clear |
| **AGT-06** | **Agent distribution kit:** reviewed `SKILL.md` / `AGENTS.md` user section / `llms.txt` / examples for Claude Code, Codex, Cursor, OpenCode using `vault run --only` (never `get --show`/export); content-hash pinned; prominent warning that skills/tool descriptions are advisory, not enforcement | P1 | S–M | MEM-03, AGT-04 docs | Skill reviewed + hash-pinned; examples run against demo vault without printing secrets; docs warn advisory-only; no example logs secrets |
| **AGT-07** | **Audit export & tamper evidence:** `vault audit verify` hash-chain check; `vault audit export --jsonl` (`0600`, documented schema); sample verifier; docs state same-user can tamper (user-facing transparency, not compliance WORM) | P2 | S–M | AGT-01 | Tamper test detects modified/deleted record; export validates schema; no secret/sentinel in records; limitations documented |
| **AGT-08** | **Prompt-injection & exfiltration test suite:** malicious fixtures (repo comments/files, MCP tool output, help text) try to make broker/model reveal values or run disallowed commands; token/parameter fuzzing; assert responses contain names/hashes only; run in CI and before release | P0 | M | AGT-03/04 | Suite fails if any broker response returns a secret/sentinel or disallowed run passes; fixtures included; limitations documented |
| **AGT-09** | **Grant/session/lock integration:** `lock`/`lock --forget` revokes ephemeral sessions/grants; TTL expiry; `grant revoke` immediate; audit records revocation; doctor lists active grants (label/scope/TTL, not tokens) | P1 | S | AGT-03, SEC-04 | After lock, grant token fails; revoke immediate; doctor shows active grant metadata only; fixed-clock tests |
| **SEC-16** | **Independent security review/audit & remediation:** external review of envelope v2/AAD, KDF/versioning, Keychain/Touch ID, backup/restore, permissions, memory, parsers/export, grant store, MCP broker; fix Critical/High; publish scope + findings summary; re-test | P0 | XL | SEC-17, SEC-05..11, AGT-03/04 | Report delivered; zero unresolved Critical/High; Medium/Low owned/accepted; public summary + remediation commits; regression test per finding; G3 signed |
| **DAT-11** | **`vault guard` repo leak guard:** pre-commit hook scans staged files against stored plaintext checksums (SHA-256, no decryption) of managed secret values and flags plaintext `.env`; install/uninstall; `--staged`/`--all`; documented caveat (unkeyed hash enables dictionary check if DB stolen; best-effort, not a boundary) | P2 | M | ARC-04, SEC-14 | Sentinel value staged → commit blocked without printing the secret; unmanaged file passes; `.env` warning; hook install/uninstall clean; 10k-line repo performance test; no network |
| **DAT-12** | **Multi-vault workspaces/profiles:** `.vault.toml` profiles (`dev`/`staging`), `--vault <path>`/`VAULT_PATH`, optional `vault diff --vault` between two vaults (masked/metadata), link supports profile; no sync/merge semantics | P2 | M | DX-08, ARC-03 | Profile selects project/env; `--vault` selects alternate DB; diff shows key presence/masked differences; no secrets by default; docs |
| **BLD-03** | **Windows feasibility spike (not a support promise):** attempt build against Blood experimental `windows-x86_64`; run `--version`/`--help` and smoke in CI/VM if possible; list POSIX-only code; produce go/no-go + effort estimate for BLD-12 | P3 | M | BLD-05 | Written report with build log/blockers; if no-go, docs explicitly say Windows unsupported; no Windows release artifacts unless smoke passes |
| **COM-09** | **Governance scale & Scorecard:** ≥ 2 active maintainers/reviewers, ADR/RFC process in use, versioned docs, support/cadence policy, OpenSSF Scorecard ≥ 8 (fix findings) | P1 | M | COM-04, SUP-07, COM-05 | Two maintainers with merge rights; ADR log has envelope/grant/broker decisions; Scorecard ≥ 8 with public report; support policy published |
| **COM-08** | **Security recognition:** hall of fame / acknowledgments page (funded bug bounty only later if revenue/sponsorship supports it) | P3 | S | SUP-06 | Page exists; disclosure workflow links it; no bounty promise unless funded |

---

## Phase 0.4+ — Longer bets, evidence-gated (H2 2027+)

No item here is scheduled without (a) an accepted ADR with threat-model delta, (b) user evidence or a standards obligation, (c) a Blood capability proof, and (d) an independent review plan/budget. All are P3 until then and can be killed without controversy.

| ID | Bet | Pri | Effort | Prerequisite | Acceptance / kill criterion |
|---|---|---|---|---|---|
| **SEC-18** | **Post-quantum stance ADR + hybrid recipient direction:** document symmetric AES-256/Argon2id PQ reasoning; any public-key sharing/recipients must use hybrid ML-KEM-768 + X25519 (or age interop) with versioned recipient format; no compliance claim | P3 | S–M | SEC-14/16, sharing evidence | ADR accepted; if recipient feature, hybrid vectors + age interop test; docs explicitly no PQC/FIPS compliance claim. Kill if no sharing feature funded |
| **SEC-19** | **Hardware-backed key wrapping:** wrap DEK with Secure Enclave key (macOS signed helper, user presence/biometry via `SecAccessControl`), TPM 2.0/systemd-creds/Windows Hello where available; recovery/export path; optional per-vault binding; DEK export wrapped for backup so hardware loss doesn't lose data | P3 | L | SEC-16, BLD-09, evidence | Prototype on macOS arm64 + Linux x86_64; wrap/unwrap requires user presence; loss-of-hardware recovery documented/tested; fixtures compatible; threat model updated. Kill if safe recovery/recovery UX can't be built or demand absent |
| **SEC-14 implementation** | **Metadata confidentiality implementation (only if SEC-14 ADR chooses it):** optional app-layer encryption of sensitive tags/names or SQLCipher-like page encryption, migration/search trade-offs, Blood SQLite feasibility | P3 | L | SEC-14 ADR, SEC-16, Blood feasibility | ADR decision; if implemented, migration + fixture compatibility + FTS behavior + perf tests; default unchanged or opt-in |
| **SEC-20** | **Continuous assurance & annual re-audit:** schedule re-review of crypto/broker/backup; bug bounty if funded; threat-model review each major | P3 | L | SEC-16, funding | Annual audit contracted/completed; findings tracked; security page updated |
| **DAT-13** | **Team-adjacent offline bundles with recipients (age interop, PQ hybrid):** multi-recipient encrypted handoff + verification instructions; optional sender signatures; no server, no sync | P3 | L | SEC-18, SEC-16, user evidence | Design + threat model + audit; age-interoperable output; tamper/recipient tests; docs state offline handoff only. Kill if it needs a server/account or evidence absent |
| **BLD-12** | **Windows x86_64 official support + Credential Manager/DPAPI:** only if BLD-03 proved build/run and Blood marks target supported; credential adapter, path/process handling, Windows CI, installer, signing | P3 | L | BLD-03 green, BLD-05, SEC-16 | Windows CI smoke green; credential storage adapter TTL-backed; installer/uninstaller; docs claim support only then. Kill/defer until Blood ships supported target + tests |
| **BLD-08** | **Native companion app (approval/lock status) OR WASM read-only sample-data demo:** only if `pkg/ui` stabilizes and users ask for approval/lock visibility; WASM only with test data, never real secrets | P3 | L | COM-04, user evidence | Prototype evaluated by users; no real secrets in WASM demo; no release-matrix impact if dropped |
| **BLD-11** | **Publish reusable `vault.*` libraries post-audit:** tag stable modules (e.g., envelope, transfer) with semver + docs only after SEC-16 | P3 | M | SEC-16, BLD-05 | Package tagged, API docs, compatibility promise, tests from clean workspace; no private crypto packaging until pinned |
| **SUP-13** | **SLSA L3 reusable workflows + reproducible release:** isolated signing job with OIDC, no user-controlled scripts in signing path; only if reproducible builds feasible and multiple maintainers exist | P3 | L | SUP-08, COM-04 | Reusable workflow isolation; signing secrets inaccessible to build; `gh attestation verify` + reproducible check documented; SLSA claim accurate to current spec (v1.2) |
| **AGT-10** | **Native approval companion / broker hardening beyond CLI:** depends on BLD-08 and measured broker adoption; multi-agent identities, richer policies | P3 | L | BLD-08, AGT-04 adoption data, SEC-16 | Usage evidence + security review + prototype evaluation. Kill if usage not measured/needed |

---

## Cross-cutting workstreams

Each workstream is standing discipline across phases; roadmap IDs are the units of tracking. The full report §7 has the complete standards, evidence links, and designs.

| WS | Scope | Key roadmap items | Definition of done |
|---|---|---|---|
| **WS1 Security, crypto & key management** | Argon2id descriptor/calibration; password policy; DEK/KEK; envelope v2 + canonical AAD; nonce/usage policy; checksums; explicit upgrade; `passwd`/`rekey`; Keychain/Touch ID; session TTL; file modes; threat model; audit | SEC-01–20, ARC-02, DAT-01, PRF-02/03, MEM-05, SUP-01–06, DX-07 | Every control has ADR (where design choice), automated/manual-OS test, checklist evidence row; 0 open Critical/High at G1/G3; docs only tested claims |
| **WS2 Data integrity, backups & migrations** | Transactions/rollback; lifecycle metadata; metadata-only paths; migration ledger/checksums; `vault upgrade`; snapshot + verify + rollback restore + sidecars; SQLite pin ≥3.51.3 (or backport); `secure_delete`/FTS maintenance; fixture guard; 0600 | DAT-01–05, PRF-02/03/04, SEC-11/15, OBS-02, DAT-08, DAT-09, ARC-10 | Real temp-dir SQLite tests for concurrent backup, corruption, restore rollback, sidecars, crash injection, ledger tamper, modes; fixtures green; no migration-count tests |
| **WS3 Memory & process handling** | Secret input channels (stdin/FD/file, no argv, multiline); `get --raw`; masking; `run` supervisor (stdio/signals/exit/streaming); `--only`, env filter, dry-run metadata-only; child-output masking; wipe/core dumps/mlock docs; sentinel sweep | MEM-01–08, SEC-12, SEC-08, DAT-06, DX-02/06, ARC-06 | No documented path accepts argv secret; raw byte-exact; `run` PTY/stdio/signal matrix passes; sentinel sweep green; core-dump limit verified; threat model states memory limits |
| **WS4 Architecture, refactoring & tests** | D1–D12; capability/lint guard; test pyramid; acceptance harness; fixture/property/fuzz/sentinel suites; CI gates; review rules | ARC-01–10, DAT-01–06, SEC-01/11/12, DX-01, MEM-02/07, SUP-09 | Every command/alias/error class has dispatch test; fixture guard + sentinel sweep in CI; nightly fuzz smoke; lint tightened; capability table enforced; zero implementation-coupled tests in touched modules |
| **WS5 CLI/TUI DX, docs & accessibility** | Command table; per-command help/man; dynamic completions; JSON + error schemas; global flags (`--json`, `--no-input`, `--quiet`, `--verbose`, color/plain, `--yes`); `doctor`/`status`; XDG/config; onboarding; docs truth + single source; accessibility (width, ASCII, color, screen reader, reduced motion, sound off) | DX-01–11, ARC-03/04/05, MEM-01/06, DAT-02/06/07, BLD-07/10, COM-07, OBS-01/03 | Help/JSON/completion cover 100% commands; schemas tested; docs-claims green; accessibility checklist done; no 0644 outputs; no literal secrets in docs |
| **WS6 Agent integration** | `run --only`/audit/timeout/approval primitives (0.2); scoped grants; stdio-only fixed-tool MCP broker with no value tool; approvals bound to exact params consumed atomically; prompt-injection/exfiltration tests; hash-pinned skill/agent kit; explicit limits | MEM-03/04, AGT-01–10, SEC-16, DAT-11, DX-08, BLD-09 | G3: grant scope/TTL/revoke/replay tests; broker deny-by-default; no sockets/`.Net`; 0 value-returning model tools; 100% calls audited; independent review closed with zero unresolved High/Critical; skill kit hash-pinned; docs say "not a sandbox" |
| **WS7 Blood ecosystem, toolchain, packaging & platforms** | Pinned toolchain + lockfile; verify downloads; 0.0.23 upgrade (0.2) with next-stable CI; 0.0.24 readiness; linux-arm64 (0.2); Linux session cache; package managers (Homebrew/AUR/apt/nix); embedded/XDG migrations; macOS signing/notarization; platform matrix honesty; no registry; publish `vault.*` libs only post-audit; no native UI/WASM before evidence | BLD-01–12, ARC-08, SUP-02/10, DAT-04, DX-10, COM-05 | Every announced target has CI smoke; every package channel installs working signed/attested binary + completions/man pages and uninstalls cleanly; binary works without external migrations; toolchain upgrade runbook tested |
| **WS8 Supply-chain & release hardening** | Pin Actions + Blood installer to SHA/checksum; installer fail-closed; protected release env; CODEOWNERS workflows; `actions/attest` + release SBOM; signed checksums (Sigstore/minisign); notarization; private disclosure/advisories/CVE; Scorecard; dependency vuln gate; reproducible-build experiment; SLSA L3 only if feasible | SUP-01–13, BLD-05/09, COM-02 | All 0.1.3 + 0.2 controls live and CI-verified; `gh attestation verify` 100%; 0 mutable refs; Scorecard ≥ 8 by 0.3; critical alerts open = 0 at release; installer fail-closed 100% |
| **WS9 Community, governance, licensing & launch** | SECURITY/CONTRIBUTING/COC/templates/topics; repo security settings; second maintainer/reviewer; ADR/RFC process; versioned docs; support/cadence policy; MIT + optional sponsorship/support only; launch only after G1; feedback loops; hall of fame | COM-01–09, DX-07/10, BLD-10, SUP-06 | All health files/settings live; G1 signed before launch; second maintainer/reviewer active by G3; ADR log current; support/cadence policy published; Scorecard ≥ 8 |
| **WS10 Observability & diagnostics (privacy-preserving)** | Local-only `--verbose`, `doctor`/`status`, `doctor --bundle` allowlisted, `vault maintenance`, `vault stats`, audit journal/verify/export, structured errors; **no telemetry, analytics, crash upload, or update checks** | DX-03/04, OBS-01–03, AGT-01/07, SEC-15, PRF-01 | Verbose/doctor/maintenance/bundle sentinel-tested; bundle content allowlist documented; no network code paths in diagnostics; threat model says what diagnostics reveal |
| **WS11 Performance & compatibility** | Measured benchmarks + CI budgets; KDF calibration; published performance page; five+ version axes (schema, envelope, KDF, export, JSON, audit/grant, CLI SemVer); dual-read v1; explicit migrations; fixture guard | PRF-01–04, SEC-06, ARC-10, COM-07 | Benchmarks published + budgets; `docs/compatibility.md` adopted; matrix tests each row; every new format versioned; landing claims backed by data |

### Compatibility and versioning policy (PRF-02)

| Surface | Version marker | Pre-1.0 policy | Migration |
|---|---|---|---|
| SQLite schema | `vault_metadata.version` + `schema_migrations` ledger | v1 readable forever; additive tables only until explicit bump; newer schema refused (`SchemaTooNew`) | Explicit `vault upgrade` with verified backup |
| Value envelope | `envelope_version` header | v1 read forever; write v2 only after `upgrade`; no silent conversion on open | `vault upgrade --check/--apply` |
| KDF | descriptor `kdf_id` + params | Old descriptors unlock; new writes use calibrated default; password/KDF change re-wraps DEK only | Rewrap on `passwd`/`upgrade` |
| Exports (env/JSON/YAML) | documented shapes + `--include-meta` | Golden fixture shapes preserved; escaping fixes must not change simple outputs; new fields additive | Explicit flags only |
| JSON CLI/error output | `schema_version` | Additive fields only within a version; breaking → bump + release note | Documented in CHANGELOG |
| Audit/grant records | `schema_version` field | Additive; unknown fields ignored | Local migration |
| Bundle format | bundle format version | Versioned header; unknown version refused clearly | Re-export |
| CLI SemVer | package/tag/binary | Pre-1.0: minor adds features/rare behavior change with note; patches fix/safety; post-1.0 strict SemVer; never rename `version` (add `history`) | CHANGELOG + `docs/UPGRADE.md` |
| Go-era fixtures | `testdata/vault-v1/` hashes | Never regenerate; always readable; tests copy before opening | — |

**Proposed performance budgets (hypotheses to replace with measured baselines via PRF-01):** `--version`/`--help` < 50 ms; Argon2id unlock 0.5–1.0 s on each target; warm `get` < 75 ms; `set`/`rotate` < 100 ms; FTS search on 10k secrets < 100 ms; `run` wrapper overhead < 30 ms; backup 10 MB < 1 s; report archive/binary sizes, no hard target. Benchmarks report medians/IQR, hardware/OS/toolchain, reproducible script; CI tolerance bands catch regressions, not marketing.

---

## Success metrics (privacy-preserving; no telemetry)

Measured from repo/CI/release data (GitHub release downloads, issue labels, PR cycle time, test checklists, Scorecard), scripted local benchmarks, and opt-in interviews/usability sessions. **No in-product metrics, ever.**

| Area | Metric | Baseline | 0.1.x (G1) | 0.2 (G2) | 0.3 (G3) |
|---|---|---|---|---|---|
| Security | Open P0/P1 security & data-loss findings | 12+ verified gaps | **0 P0**; P1 owned | 0 P0/P1 | 0 Critical/High after audit |
| Security | Sentinel-secret leaks (commands/errors/JSON/verbose/audit/doctor/bundle/run) | Untested | 0 | 0 | 0 incl. broker |
| Security | Files looser than `0600` / dirs `0700` under umask 022 | DB/backup/export observed 0644 | 0 | 0 | 0 |
| Security | Crypto vectors + tamper matrix + v1 fixture compatibility | v1 golden only | v2 vectors + matrix + fixtures green | Maintained | + audit evidence |
| Security | Open Critical/High from independent review | n/a | n/a | Review procured with signed scope | **0 unresolved**, summary public |
| Quality | Commands/aliases/error classes with dispatch acceptance tests | 2 CLI helper tests, 0 handlers | 100% checklist | Maintained | Maintained |
| Quality | Behavior-level test blocks | 39 (2 CLI, 0 keychain) | ≥ 100 + checklist | ≥ 140 | + broker/grant suites |
| Quality | Fixture hash changes / compatibility pass | No guard | 0 / 100% | 0 / 100% | 0 / 100% |
| Quality | Nightly generated/fuzz campaign | None | — | Non-zero nightly, 0 unresolved crashes | Maintained |
| DX | Commands with per-command help/man + `--json` + generated completion | Help top-level, JSON only `get`, static completion | 100% | 100% + man pages + versioned docs | Maintained |
| DX | Docs claims tested or removed | 0 tests, several false claims | 100% of claims list | Maintained | Maintained |
| DX | `run` streaming / stdin / signal test | Buffered, stdin EOF | < 300 ms streaming, stdin works, Ctrl-C forwarded | Maintained | Maintained |
| Distribution | Smoke-tested prebuilt targets | 2 | 2 + trial linux-arm64 | **3** (adds linux-arm64) | 3 + Windows spike report |
| Distribution | Package managers with clean install/uninstall | 0 | 0 | ≥ 2 (Homebrew + one Linux) | Maintained |
| Distribution | Releases with attestations + SBOM + signature/notarization | 0 | Attestation + SBOM (0.1.3) | + signed sums + notarized macOS | Maintained |
| Distribution | OpenSSF Scorecard | Not run | ≥ 5 | ≥ 7 | **≥ 8** |
| Distribution | Installer fail-closed on missing/tampered checksum | No (fail-open) | Yes | Yes + signature verify | Yes |
| Agent safety | Model-facing tools returning secret values | n/a (no agent surface) | 0 | 0 | **0 — no `get_secret` tool** |
| Agent safety | Broker calls audited / approval replay tests | n/a | — | Audit journal + `--actor`/`--approve` tests (0.2) | 100% audited; 100% replay/race tests pass |
| Agent safety | Ambient session lifetime | Unlimited; master cached by default | TTL, no default master cache (0.1.2) | + explicit non-TTY auth | + scoped grants revoked on lock |
| Performance | Argon2id unlock median on linux-x86_64 + macos-arm64 | Unmeasured | Calibrated descriptor + benchmarks | Published with method, within 0.5–1.0 s | Regression band enforced |
| Community | Active maintainers/reviewers with merge rights | 1 | 1 + external reviewer for high-risk diffs | ≥ 2 candidates onboarded | **≥ 2 active** |
| Community | Health files, reporting path, repo protections | None/disabled | All live | Scorecard/branch protection | Governance/versioned docs/support policy |
| Community | Median first issue response (best effort) | n/a | ≤ 7 days | ≤ 7 days | ≤ 7 days |
| Compatibility | Matrix rows passing (schema, envelope, KDF, export, JSON, audit, CLI) | Partial/ad hoc | Policy adopted; schema/envelope/export green | + JSON/upgrade/audit | + grant/bundle |

---

## Top risks (full register with likelihood/impact/early-warning/mitigation in report §10)

| ID | Risk | Mitigation / phase |
|---|---|---|
| R01 | Data loss/corruption during envelope migration, rekey, or restore | Fixture-copy tests, verified pre-backup, transaction/temp DB, sample decrypt, rollback, two-reviewer rule, no auto-migrate (0.1.2–0.2) |
| R02 | Blood toolchain breaking change blocks CI | Pin until dedicated upgrade PR, next-stable CI, rollback tag, never mix upgrade with crypto/schema (0.2) |
| R03 | Blood crypto/SQLite library bug or surprise | Keep behind `vault.crypto`; RFC/NIST vectors; audit includes bindings; spikes for SQLite APIs/version; keep pre-alpha warning (0.1–0.3) |
| R04 | Keychain ACL infeasible under no-FFI / signing unavailable | ADR: signed helper vs honest Touch ID downgrade; never ship `-A`; password remains root secret (0.1.1) |
| R05 | Audit too expensive/delayed or findings force redesign | Tight scope, procure early in 0.2, keep 0.3 preview until closed, publish outcome (0.2–0.3) |
| R06 | Solo-maintainer burnout/bus factor | Recruit second reviewer/maintainer, runbooks/ADRs, cut P2/P3 first, gates over dates |
| R07 | Scope creep to sync/cloud/team/per-identity | Anti-pattern list, decision rules, ADR + evidence required, guard blocks `.Net`/Postgres |
| R08 | Agent broker exploited (prompt injection/tool poisoning) | No value tool, fixed tools, stdio-only, deny-by-default grants, exact-param approvals, injection suite, audit before non-preview, kill switch |
| R09 | Approval fatigue defeats approvals | Precise, rare, scope-bound approvals/TTL grants; measure prompts; UX review |
| R10 | Overclaiming/docs drift destroys trust | Claims tests, pre-alpha warning until audit, launch only after G1, no compliance/security wording pre-G3 |
| R11 | Cross-platform work exceeds value (Linux cache/Windows) | Port + timebox; Windows only if Blood target green + evidence; document unsupported honestly |
| R12 | KDF calibration hurts UX or weakens security | Measure both targets, keep 64 MiB/t=3/p=4 floor, calibrate 0.5–1.0 s, descriptor, no silent lowering |
| R13 | Users expect full-DB encryption; metadata leakage surprise | Prominent metadata docs, SEC-14 ADR, optional sensitive-tag exclusion; no "everything encrypted" claim |
| R14 | Supply-chain compromise (CI/deps/toolchain/channels) | SHA pins, least privilege, protected release env, attest/SBOM/signing, Scorecard, dependency gate, verified toolchain downloads |
| R15 | Fixture corruption/compat break | Hash guard, never regenerate, copy before open, dual-read, explicit upgrade, review rule |
| R16 | Secret leak via logs/errors/JSON/child output/audit/diagnostics | Central output, sentinel sweep auto-enumerating commands, `--only`/masking, allowlisted bundles, review |
| R17 | Low adoption or poor launch reception | Launch only after G1, honest framing, effortless first run, pass/SOPS/direnv comparisons, feedback-driven 0.2 |
| R18 | License/governance conflict | MIT recorded, CONTRIBUTING/COC, ADR/RFC, transparent decisions, co-maintainers, avoid BSL/FCL |
| R19 | SQLite/WAL binding gaps (no tx/backup API, old version) | Week-1 spikes; fallback design (lock+checkpoint+verify, single-writer); pin version; if no transactions block DAT-01/import atomicity or redesign |
| R20 | Diagnostics/audit leak sensitive metadata | Allowlist-only bundle, no key names by default, no argv/values in audit, 0600, user-initiated only |

---

## Decisions, ADRs, and open questions

### Decision log (recommendations awaiting maintainer approval)

| ID | Decision | Status |
|---|---|---|
| D-01 | 0.1.x is a ship-blocking trust sprint before launch/agent work | Proposed |
| D-02 | Envelope v2 (DEK/KEK + canonical AAD) with v1 dual-read + explicit `vault upgrade` | Proposed |
| D-03 | Remove `-A`, argv key passing, user-writable Touch ID helper; signed helper or honest downgrade | Proposed |
| D-04 | Snapshot-verified, lock-aware backup/restore with sidecar cleanup; explicit 0600 modes | Proposed |
| D-05 | Permanent non-goals: no sync/cloud/team server, no `get_secret` MCP, no telemetry, no pre-audit production/compliance/PQC claims | Proposed |
| D-06 | Independent security review before 0.3 non-preview; procure in 0.2 | Proposed |
| D-07 | Deliver through D1–D12 deepening + CLI dispatch acceptance harness | Proposed |
| D-08 | Keep MIT; monetize only optional trust/support/convenience | Proposed |
| D-09 | No public launch before Gate G1 | Proposed |
| D-10 | Schema v1 + envelope v1 read forever pre-1.0; new persisted formats only via explicit upgrade + version fields | Proposed |
| D-11 | Document metadata/FTS as non-secret; no SQLCipher/page encryption until SEC-14 ADR + feasibility + audit | Proposed |
| D-12 | `run` default stays all-secrets of the linked env through 0.2; `--only` required for scoped/agent use and default in agent/broker paths | Proposed |
| D-13 | Never claim Touch ID/biometric encryption unless the key is OS ACL-bound; otherwise "convenience unlock" | Proposed |
| D-14 | Use ASVS 5.0.0-informed checklist with evidence; never claim ASVS certification | Proposed |
| D-15 | Best-effort disclosure now via SECURITY.md; bug bounty only if funded; GitHub advisories/CVE path | Proposed |
| D-16 | Versioned JSON/error schemas + compatibility matrix from first release; additive within a version | Proposed |
| D-17 | MCP broker, when built, is a separate stdio-only binary/package with fixed tools, no value-returning tool, no `.Net` | Proposed |
| D-18 | Gates over dates: move dates, never compress a gate; P2 may slip, P0/P1 may not | Proposed |
| D-19 | Master-key session caching off by default; random TTL session key only; `--remember-master` opt-in | Proposed |
| D-20 | Release cadence follows gates; patches/security fixes as needed; no fixed feature-date promises until 0.3 | Proposed |

### ADR queue (in `docs/adr/`)

| ADR | Decision | Needed by |
|---|---|---|
| ADR-0001 | Threat model & adversary boundary | 0.1.1 |
| ADR-0002 | Envelope v2 format: header, canonical AAD, DEK/KEK wrap, key_id/epoch, nonce counter | 0.1.2 |
| ADR-0003 | KDF descriptor, calibration, password policy + offline blocklist | 0.1.2 |
| ADR-0004 | Keychain access control & Touch ID under no-FFI (ACL `-T` vs signed helper vs downgrade; no-argv) | 0.1.1 |
| ADR-0005 | Session cache: random session key, TTL/idle defaults, `--remember-master`, lock/sleep, legacy migration | 0.1.2 |
| ADR-0006 | Backup/restore/migration policy: snapshot API or lock+checkpoint fallback, verification, sidecars, rollback, ledger baseline, SQLite version pin | 0.1.2 |
| ADR-0007 | Compatibility & versioning policy; pre-1.0 SemVer behavior | 0.1.1 |
| ADR-0008 | Metadata confidentiality/FTS/`secure_delete`; SQLCipher position | 0.2 |
| ADR-0009 | Secret input/output and `run` process contract | 0.1.3 |
| ADR-0010 | `vault upgrade` behavior, pre-backup, rollback, report, when migrations run | 0.1.2 |
| ADR-0011 | Error taxonomy, exit codes, JSON schemas & versioning | 0.1.3 |
| ADR-0012 | Agent grants: scope/glob semantics, ops, TTL/max-uses, token hash/storage, revocation, additive schema | 0.3 (design 0.2) |
| ADR-0013 | Stdio MCP broker tools, param binding, rate limits, preview gating, kill switch | 0.3 (design 0.2) |
| ADR-0014 | Platform matrix, Linux session cache, Windows/macOS Intel stance, Blood upgrade cadence | 0.2 |
| ADR-0015 | Licensing, monetization, governance (MIT, reviewers, RFC/ADR, support policy) | 0.1.1–0.2 |
| ADR-0016 | Post-quantum stance + recipient bundles (age interop vs hybrid ML-KEM-768 + X25519) | 0.4+ |
| ADR-0017 | Hardware-backed key wrapping & recovery | 0.4+ |
| ADR-0018 | Telemetry-free observability boundary: diagnostics/audit content, retention, redaction | 0.1.3–0.2 |
| ADR-0019 | Site/docs single-source & versioning | 0.1.1–0.2 |

### Open questions

| # | Question | How/when resolved |
|---|---|---|
| Q-01 | Is the GitHub repo public or private in release state? (affects Sigstore transparency log) | Confirm by 0.1.1 |
| Q-02 | Does Blood `sql` 0.0.22 support transactions? Fallback? | Spike U-01 week 1 |
| Q-03 | Online Backup API / `VACUUM INTO` / integrity_check / FTS rebuild availability? | Spike U-02 week 1 |
| Q-04 | Can Keychain ACL (`-T`) or a signed helper ship under no-FFI without Unsafe? Cost? | Spike U-07 + ADR-0004 by 0.1.1 |
| Q-05 | Which process/signal/test-layer APIs exist in 0.0.22? | Spike U-05/U-08 week 1 |
| Q-06 | Does `std.json` exist in 0.0.22? | Spike U-06 week 1 |
| Q-07 | SQLite version/pragmas/foreign_keys; WAL-reset fix present? | Spike U-04 week 1 |
| Q-08 | `write_atomic` mode/fsync semantics? | Spike U-03/U-11 week 1 |
| Q-09 | Do developers prefer explicit `vault run` or opt-in direnv-style hooks? | 5–10 interviews during 0.2 |
| Q-10 | Willingness to pay for support/training/signed installers? | Interviews in 0.2–0.3 |
| Q-11 | Is plaintext metadata/FTS acceptable with docs, or does it block adoption? | Feedback + ADR-0008 in 0.2 |
| Q-12 | Is Windows demand high enough to fund BLD-12 if Blood supports it? | Issues/downloads + BLD-03 spike in 0.3 |
| Q-13 | What audit scope/budget/vendor/timeline is realistic? | Quotes + scope doc by week 10 |
| Q-14 | Do users/agents need MCP broker or are CLI + `run --only` + skill enough? | Preview feedback 0.2–0.3; broker preview until G3 |
| Q-15 | Which offline breached-password list is license-compatible and how big? | Evaluate by 0.1.2 |
| Q-16 | Should `run` enforce `.vault.toml allowed_keys` or scoped-by-default even without `--only`? | After 0.2 usage data; revisit 0.3 |
| Q-17 | Do Go-era fixtures contain non-UTF-8 values or metadata blocking checksum/UTF-8 changes? | Fixture scan weeks 1–3 |
| Q-18 | Which launch channels actually reach users (no analytics)? | GitHub traffic + referral mentions after launch |

---

## What not to build or claim yet

### Claim discipline (keep README/site/help/release notes accurate)

| Topic | Accurate wording now | Needed before stronger claim |
|---|---|---|
| Encryption | "Secret values are encrypted with AES-256-GCM using an Argon2id-derived key via Blood's pre-alpha, unaudited crypto. Metadata such as project names, secret keys, tags, and timestamps is not encrypted." | Envelope v2/AAD/KDF descriptor + independent review (SEC-05/06/16) |
| 0600 permissions | Do not claim; say permission hardening is planned for 0.1.1 (empirically 0644 today) | SEC-10 tests Linux + macOS |
| stdin | Remove the claim; pipe fails today | MEM-01 tests |
| Touch ID | "Touch ID is a macOS convenience gate on `vault unlock`; the master password remains the root secret; cached items are not biometric-protected until hardening lands." | SEC-01–03 + ADR-0004 + review |
| Backup/restore safety | Document limitations until SEC-11 ("use backup while no other Vault process is writing; restore requires `--force` and checks only basic markers") | Snapshot/verify/rollback/sidecar tests |
| Password rules as best practice | Describe requirement neutrally; prefer passphrase guidance | SEC-07 policy + tests |
| Session security | "Session caching stores key material in the login Keychain; run `vault lock --forget` on shared machines" until fixed | SEC-01/04 |
| "Fast native binary" | No speed claim; "native Blood binary" | PRF-01 benchmark data |
| Command completeness / counts | Link versioned command reference; avoid counts | DX-01/07 |
| "Locked by fixtures" | "Go-era vault files are intended to remain readable; database compatibility is covered by fixture tests" | ARC-10 + PRF-04 matrix |
| Platforms | "Prebuilt for Linux x86_64 and macOS arm64; other targets build from source where Blood supports them." | BLD-01/12 + CI smoke |
| "zero-knowledge / military-grade / unbreakable" | Never use | Permanent |
| "Audited / production-ready" | "Pre-alpha, unaudited; local development tool, not a production security boundary" | G3: audit closed, High/Critical fixed, scope published |
| "Post-quantum / FIPS / SOC 2 / HIPAA" | "At-rest symmetric crypto (AES-256, Argon2id) is not affected by Shor's algorithm; public-key sharing is not implemented." No compliance claim | SEC-18 if recipients; formal validation only if pursued |
| Team sharing / sync | "No sync or server. Offline encrypted bundles (0.2) are manual handoff, not sync." | DAT-09 only, labeled offline |
| Malware/keyloggers | "Protects vault files/backups at rest and scopes what `run` injects; not a sandbox; same-user processes with an unlocked session are outside protection." | Threat model + audit |
| Agent safety / MCP | "No agent integration exists yet. Do not let untrusted agents run while unlocked; use `vault lock --forget` when not in use." Do not tease MCP until grants/audit/approval + preview | AGT-01–09 + G3 |
| "Secrets never touch disk/memory/logs" | "Secret values are stored encrypted in the vault file and decrypted into process memory only when needed. Use `--stdin`/`--raw` (planned)." | MEM-*, SEC-12, threat model |
| Backup encryption | "Values inside the vault and its backups are encrypted; text such as project/environment/secret names and tags is not." | SEC-14 decision |
| Package managers / signed install | "Install from GitHub release archives or the installer script (checksum verification fail-closed in 0.1.1)." | BLD-06, SUP-01/03/04 |

**Local only policy:** Vault remains a local developer tool with no network sync until an AWS-LC release and a stable Blood release both exist. The repository is MIT licensed, so anyone may fork it and build a cloud or network side for an internal network at their own risk; that fork is not supported or endorsed by this project, and no upstream cloud tier or sync service is planned before those releases.

**Hard "not yet":** no public launch/Show HN before G1; no "agent-safe/audited" wording before G2/G3; no `.env`/YAML round-trip guarantee before DAT-06; no MCP/skill claiming enforcement before AGT + G3; no default auto-loading secrets in shells (DX-09 is opt-in); no Windows/macOS Intel/WASM/browser vault handling real secrets; no SQLCipher/metadata encryption before ADR-0008 + Blood feasibility; no auto-migration on open; no removing legacy sync tables pre-major; no reusable `vault.*` libraries pre-audit; no paid/cloud tiers; no feature-bloat parity chase (expose Vault as a local provider/manifest instead). Evidence-gated 0.4+ bets are the last table above; they need ADR + user evidence + capability proof + review.

---

## First 30 days and next 90 days (issue-sized backlog)

Every task: link its roadmap ID; include/update its acceptance test in the same PR; keep fixture hashes unchanged and fixture suite green; update CHANGELOG `Unreleased` + docs; high-risk paths get a second or recorded external reviewer. Estimates: S ≤ 2 d, M 3–10 d, L 11–25 d.

### First 30 days (weeks 1–4; v0.1.1 complete + v0.1.2 underway)

| Task | Issue-sized task | Roadmap | Est | Acceptance test |
|---|---|---|---|---|
| 30-01 | Spike U-01: Blood 0.0.22 transactions on memory + temp SQLite; go/no-go + fallback in ADR notes | DAT-01, G0 | S–M | Two inserts + forced error rolls back first (or documented alternative with test proof) |
| 30-02 | Spike U-02/U-04: SQLite version, `foreign_keys`, Online Backup API/`VACUUM INTO`/integrity_check/secure_delete/FTS rebuild availability | SEC-11, DAT-05 | S–M | Spike note with exact APIs/version + fallback design if unavailable |
| 30-03 | Spike U-03/U-11: `write_atomic` mode/fsync + actual DB/WAL/SHM/journal modes on Linux + macOS under umask 022 | SEC-10 | S | Stat/spike note; lists what SEC-10 must set explicitly |
| 30-04 | Spike U-05/U-08: `std.sys` inherited process/signal APIs + available test layers in 0.0.22 | MEM-02, ARC-06 | S–M | Note with signatures; fake-port plan for missing layers |
| 30-05 | Spike U-07: `security` no-argv alternatives + `-T` ACL feasibility; draft ADR-0004 | SEC-01/02/03 | S–M | ADR draft + test transcript; no real vault touched |
| 30-06 | Spike U-06 + fixture scan (Q-17): `std.json` availability; non-UTF-8 values in fixtures (counts only) | DAT-06, SEC-08 | S | Spike note + fixture scan report (no secret values printed) |
| 30-07 | Community health files: SECURITY/CONTRIBUTING/CODE_OF_CONDUCT, issue/PR templates, topics | COM-01 | S | Files linked from README; topics via API; templates valid |
| 30-08 | Threat model v1 + ASVS checklist skeleton, linked from README | SEC-13 | M | Assets/adversaries/scope/assumptions present; checklist rows have evidence/open-ID placeholders |
| 30-09 | `docs/compatibility.md` five version axes + pre-1.0 rules | PRF-02, PRF-04 | S | Doc approved; tests reference it; version table |
| 30-10 | Harden `install.sh`: fail closed, `--insecure`, clear errors, tests | SUP-01 | S | Missing sums/tampered archive fail; `--insecure` warns + proceeds |
| 30-11 | Pin all Actions to SHA + remove `raw/HEAD` Blood installer + workflow guard test + Dependabot | SUP-02 | S | Guard fails on mutable ref/`raw/HEAD`; Dependabot valid; CI green |
| 30-12 | Protect release path: protected environment/reviewer, CODEOWNERS workflows, tag rules, runbook | SUP-05 | S | Dry-run release blocked without approval; CODEOWNERS requested; runbook matches |
| 30-13 | Release notes from CHANGELOG, prerelease flag, `Unreleased`, tag/version assert | SUP-12 | S | Dry-run body matches CHANGELOG; flag true; mismatch test fails |
| 30-14 | Enable private vuln reporting/advisories, finalize SECURITY.md, enable secret scanning/push protection/validity checks/Dependabot | SUP-06, COM-02 | S | SECURITY live; settings verified by API; test private report received; canonical links |
| 30-15 | Owner-only files: `umask 077` + explicit 0600/0700 helper applied to DB/sidecars/backups/exports/config/pre-restore; symlink rejection | SEC-10 | M | Mode tests under umask 022 for every file class Linux + macOS; symlink rejected; doctor reports modes |
| 30-16 | Keychain ACL hardening: remove `-A`, `-T`/signed-helper path, legacy item migration | SEC-01 | M | New item no `-A`; different binary denied; legacy migrated; `VAULT_NO_KEYCHAIN` works |
| 30-17 | Remove key material from `security` argv (helper via stdin/FD/interactive or signed helper) | SEC-02 | S–M | Fake-process test shows no key bytes in args; manual process inspection clean |
| 30-18 | Touch ID helper integrity: no compile/execute in `~/.cache/vault`; signature/hash verification OR honest convenience-only downgrade + docs | SEC-03 | M | No user-writable helper executed; docs corrected; manual Touch ID/fallback check |
| 30-19 | Docs truth pass + claims checklist test; safe quick-start placeholders (no argv secret), update help wording | DX-07, DX-11 | S–M | Claims checklist green in CI; grep tests; README/site/help sign-off |
| 30-20 | Site hygiene: sound off default, `sharp` declared/removed, site CI (`npm ci`/check/build) | COM-07, BLD-10 | S–M | Sound snapshot; clean site build in CI; workflow runs on site changes |
| 30-21 | Fixture hash manifest + guard job + compatibility CI on fixture copies | ARC-10 | S–M | Tamper test fails CI; compatibility job green; fixtures never opened in place |
| 30-22 | D11 harness skeleton + first dispatch tests (help/version/completion no DB; project create; set/get masked) | ARC-06 | M | Tests call `dispatch`; fresh-HOME no-file test; CI runs; no fixed `/tmp` paths |
| 30-23 | Platform stance + license/monetization decision records | BLD-04, COM-06 | S | Docs state exact prebuilt targets; decision accepted; LICENSE unchanged |
| 30-24 | Transactions (start): wrap create/update/rotate/delete/project/import paths; failure-injection rollback tests | DAT-01 | L | Injected failure after first insert leaves no partial row; fixtures green |
| 30-25 | Migration ledger + parse-before-open; `lock`/`restore`/help/version/completion never open/migrate DB | DAT-04 | M | Fresh-HOME `lock` creates no DB; tampered migration fails; re-run applies 0; usage error exits 2 before config/DB |
| 30-26 | Vault file module scaffold: snapshot + integrity check + temp 0600 rename; restore verify/rollback/sidecar handling; real-file tests | DAT-05, SEC-11 | L | Uncheckpointed rows in backup; corrupt backup rejected leaving original; sidecars removed; rollback; mode 0600 |
| 30-27 | Envelope v2 start: ADR-0002 accepted (header/canonical AAD/DEK/KEK/key_id/nonce counter), golden vectors, tamper tests, v1/v2 dispatch | SEC-05 | L | Vectors pass; dual-read; row-swap/AAD mismatch fails closed; no partial plaintext; v1 fixture decrypts |
| 30-28 | KDF descriptor + password policy: stored descriptor, calibration script both targets, min 15/no composition/Unicode/spaces + blocklist, RFC 9106 vector | SEC-06, SEC-07 | M | Descriptor round-trips; benchmark committed; policy matrix; legacy unlocks |
| 30-29 | Session policy + `SessionCache` seam: port + in-memory adapter, scripted prompt, random TTL session key, no master cache default, `--remember-master`, lock tests | SEC-04, ARC-02 | M–L | Fixed-clock expiry/lock/no-master tests; biometric fallback; legacy migration; lock creates no DB |
| 30-30 | Lifecycle metadata + metadata-only paths + verified reads: expiry/rotate update/clear + `meta`; exists/version no decrypt; checksum/UTF-8 | DAT-02, DAT-03, SEC-08 | M | Expiry/rotate/clear tests; meta without value; zero-decrypt counter tests; non-UTF-8 typed error; checksum mismatch fails |
| 30-31 | Error taxonomy + secret-ref/context start: `CliError` mapping/exit/code, `SecretRef`/`EnvRef`/`CommandContext`, migrate first handlers, reduce lint allowlist | ARC-04, ARC-01 | M | Mapping + ref tests; sentinel absent; lint passes reduced allowlist |
| 30-32 | Memory/process hygiene + sentinel smoke: `wipe` on owned buffers, core-dump disable, swap docs, first sentinel tests (get/set/export/errors) | MEM-05, SEC-12 | M | Buffer zero proof where possible; core limit verified; sentinel subset green |

**First-30 exit check (end week 4):** v0.1.1 released (30-07–30-23 done); spikes closed (30-01–30-06); at least 30-15/30-24/30-25/30-29 merged or in review. If a spike invalidates a design, write the fallback ADR before proceeding and re-estimate.

### Next 90 days (days 31–90; weeks 5–13; finish 0.1.2 → 0.1.3 → G1/launch → 0.2 start)

**Batch A — days 31–45 (weeks 5–6): finish 0.1.2**

| Task | Issue | Roadmap | Acceptance test |
|---|---|---|---|
| 90-01 | Complete envelope v2 + `vault upgrade --check/--apply` with verified pre-backup, sample decrypt, rollback, v2 writes only, v1 read | SEC-05, PRF-03 | v1 fixture copy: `--check` no change; `--apply` all secrets/versions decrypt/search/export, row-swap fails; injected failure leaves original intact |
| 90-02 | Complete backup/restore hardening: concurrent-writer snapshot, integrity failure, crash injection, `.pre-restore` 0600, sidecars, SQLite pin | SEC-11, DAT-05 | Real-file matrix: WAL with uncheckpointed rows, stale sidecars, corrupt backup, interrupted restore |
| 90-03 | Complete KDF descriptor/calibration on both targets (p=1 vs p=4), record defaults, document upgrade path | SEC-06 | Benchmark report; RFC 9106 vector; legacy unlock; descriptor change test |
| 90-04 | Keychain adapter behind `SessionCache`, strict env flags, signature/hash cache verify, legacy migration, sleep/lock clear if available | SEC-01–04, ARC-02 | Manual macOS matrix + fake-process tests; item names compatible; env switch matrix; TTL clock tests |
| 90-05 | Finish lifecycle metadata/`meta`/dashboard counts/rotation semantics + docs | DAT-02 | Clock-driven counts drop after rotate/clear; meta without value |
| 90-06 | Finish transactions, metadata-only tests, verified reads/UTF-8/checksum, store rollback/cascade tests | DAT-01/03, SEC-08 | Rollback/read matrix; decrypt counter zero where required; fixtures |
| 90-07 | Complete D1/D2/D9/D10 + handler migration; tighten lint allowlist | ARC-01/02/03/04 | Handler tests; parser/ref/config/error tables; lint passes |
| 90-08 | Test hygiene + cleanup: remove implementation-coupled tests, single version source, unused deps/caps/dead code, capability guard | ARC-07/08 | Parallel-safe tests; guard enforces caps; version single-sourced |
| 90-09 | Expand sentinel sweep across all existing commands/errors/JSON/verbose; CI gate | SEC-12, MEM-07 | Sentinel injection fails CI; command list enumerated |
| 90-10 | Fixture/upgrade matrix tests + v2 compat docs; recorded external reviewer sign-off | ARC-10, PRF-02/04 | Matrix report; sign-off linked in PR |
| 90-11 | Release v0.1.2 with curated notes/prerelease flag; SBOM/attestation prep | SUP-12 | Dry-run green both targets; notes; artifacts |

**Batch B — days 46–60 (weeks 7–8): 0.1.3 → G1**

| Task | Issue | Roadmap | Acceptance test |
|---|---|---|---|
| 90-12 | Safe secret inputs: `set --stdin/--value-fd/--value-file`, `import --stdin`, `rotate --value-file/--stdin`, 1 MiB multiline prompt, reject positional value; docs | MEM-01 | PTY/pipe tests multiline/quotes/Unicode/1 MiB; positional rejected exit 2; no argv/history |
| 90-13 | `run` supervisor: inherited stdio, direct exec vs explicit shell, signals, exit/`128+signal`, streaming; fake port + PTY tests | MEM-02 | `read` works; output streams < 300 ms; Ctrl-C forwards; exit 2 propagates; args with spaces/quotes preserved |
| 90-14 | `run` least privilege: `--only`, `VAULT_*` filter, env override replaces duplicates, dry-run zero decrypt, unknown key errors before spawn | MEM-03 | Child env exactness; dry-run counter zero; `VAULT_*` absent; unknown key exits 1 |
| 90-15 | Child output masking + `get --raw`: TTY default mask with `--no-masking`; byte-exact raw for scripts; newline/tab/ESC fidelity | MEM-04, MEM-06 | PTY mask; byte-exact raw; no ANSI in raw; docs updated |
| 90-16 | Transfer module: escaping rewrite env/JSON/YAML, metadata round-trip, atomic import, skip-errors counts, timezone-aware RFC3339, move JSON helpers out of store | DAT-06 | Golden fixtures + round-trip matrix; invalid import writes nothing; YAML special chars re-import |
| 90-17 | Destructive guards: TTY confirm, `--yes` non-TTY, optional pre-backup, restore `--force` docs | DAT-07 | Prompt test; non-TTY without `--yes` exits 2/no deletion; `--yes` deletes; pre-backup opens |
| 90-18 | Command table + help/man generation: parse/validate before config/DB open, single version, global flag positions, `history` alias, per-command help | DX-01 | Parser matrix; every help/`--help` exits 0 with flags; usage errors create no DB; `--version` matches tag; `get … --version` exits 2 |
| 90-19 | JSON everywhere + JSON errors + documented versioned schemas (`docs/reference/json.md`) | DX-02 | Schema snapshots; error objects for usage/auth/not-found/runtime; no secret unless `--show`; `jq` docs tested |
| 90-20 | `--verbose`/`--quiet` + `vault doctor`/`status` (paths/versions/integrity/mode/migrations/backup age/keychain/session; JSON; next-command hints; no secrets) | DX-03, DX-04 | Matrix initialized/uninitialized/locked/legacy/no-keychain/corrupt; sentinel absent; exit codes |
| 90-21 | Dynamic completion helper + install snippets; locked → static only, never prompts; no secrets | DX-05 | Four-shell tests; locked static only; project/env/key after unlock |
| 90-22 | D6 UI view structs + width/plain + global flags (`--no-input`, color, `--quiet`, ASCII, `NO_COLOR`, `TERM=dumb`) | ARC-05, DX-06 | Renderer/view tests; `strip_sgr`; ASCII mode; `--no-input` fails instead of prompting |
| 90-23 | Release trust: `actions/attest` for archives + CycloneDX SBOM attached (toolchain/lock digest); verification docs; CI verify | SUP-03 | `gh attestation verify` passes; SBOM attached/components; tampered artifact fails |
| 90-24 | CI hardening: full `scripts/smoke.sh` matrix Linux + macOS, fixture guard, sentinel sweep, version assert, nightly generated-input smoke | SUP-09, ARC-06 | Required checks green; nightly job; smoke covers commands/aliases |
| 90-25 | G1 gate review + launch prep: evidence checklist, open findings, reviewer sign-off, launch draft, FAQ, triage plan | COM-03, G1 | Signed gate checklist; zero open P0; post fact-checked against claims |

**Batch C — days 61–90 (weeks 9–13): launch + 0.2 start**

| Task | Issue | Roadmap | Acceptance test |
|---|---|---|---|
| 90-26 | Post-G1 launch to developer/privacy/local-first/Blood communities; triage and label feedback | COM-03 | Post links verification/limits; labels applied; no unsupported claims |
| 90-27 | linux-arm64 artifact: release matrix + installer + ARM64 smoke; docs/matrix | BLD-01 | 3 archives; smoke on linux-arm64; installer selects right archive |
| 90-28 | Linux session cache: Secret Service adapter + TTL + fake adapter tests + manual check | BLD-02 | TTL session works/expires/clears; headless fallback; adapter tests |
| 90-29 | Explicit non-TTY auth: `--password-fd`, password file mode, short-lived session token issue/revoke | MEM-08 | Headless FD script runs, token TTL/revoke; bare pipe not consumed; 0600 |
| 90-30 | `vault passwd` + `vault rekey` with pre-backup, transaction, sample decrypt, rollback, keychain invalidation, old-backup docs | SEC-09 | Old password fails/new decrypts all; rekey changes key_id+ciphertexts; failure injection preserves original; old backup needs old password |
| 90-31 | Local audit journal + `vault audit` (JSONL 0600, hash chain, names not values/argv, viewer `--json`/`--tail`, disable config; emit on mutations+run) | AGT-01 | Sentinel absent; mode 0600; hash verify; each mutation/run records; schema test; disable works |
| 90-32 | `run --actor/--timeout/--approve`: timeout kills child; approval bound to exact command/project/env/keys; audit outcomes; fake approver + manual Touch ID | AGT-02 | Timeout works; denied approval starts nothing; changed params reject; audit records |
| 90-33 | Encrypted offline bundle v1: `export/import --bundle` with Argon2id+AES-256-GCM v2 envelope, versioned header/AAD, metadata, 0600, no plaintext temp; "offline handoff, not sync" docs | DAT-09 | Round-trip incl. metadata; wrong passphrase/tamper/truncation fail closed; no plaintext temp; 0600 |
| 90-34 | Backup UX: `backup --verify`, `restore --dry-run`, `--keep N` (verify before delete, default backup only), doctor backup age, JSON reports | DAT-08 | Verify/tamper; dry-run no writes; retention keeps N newest fixed-clock + refuses bad backup; doctor stale warning |
| 90-35 | Rotation/staleness UX + generators: profiles, rotate flags, `--all-due --dry-run/--yes`, `show --json` overdue counts, `--stale`, notes | DAT-14 | Generator fixture tests; overdue counts fixed-clock; all-due dry-run lists only due; rotate advances dates |
| 90-36 | Workspace binding `.vault.toml` + `vault link` (project/env/default command/allowed keys; precedence; nested repos) | DX-08 | Valid TOML no secrets; `vault run` uses linked project/env + allowed keys; invalid file clear error; overrides |
| 90-37 | Opt-in shell integration: `vault env`/direnv snippet safe quoting, prompt lock indicator, optional `vault shell`; exposure warnings | DX-09 | `sh -n` passes with sentinel quotes/newlines; no rc auto-edit; subshell cleanup |
| 90-38 | Metadata ADR-0008 + hygiene: `secure_delete`, `vault maintenance` (integrity/checkpoint/VACUUM/FTS rebuild, dry-run, JSON) | SEC-14, SEC-15, OBS-02 | ADR + docs; raw scan after delete+VACUUM; corrupt FTS rebuild; dry-run no change |
| 90-39 | Blood 0.0.23 upgrade: workspace/lock bump, cache changes, full suite/fixtures/smoke/build all targets, rollback note; next-stable CI job | BLD-05 | Pinned 0.0.23 green; 0.0.24 exercise documented; rollback tag noted |
| 90-40 | Audit procurement: scope doc, quotes, vendor/plan, schedule aligned to G3; publish scope | SEC-17 | Scope published; vendor/contract/plan committed; schedule/budget tracked |
| 90-41 | Benchmarks + performance page: script (startup, help, KDF, get/set, search, 1 MiB, run overhead, backup, sizes), medians/IQR + hardware, publish; landing links numbers or removes speed claim | PRF-01, COM-07 | Reproducible script + report; CI budget job; landing copy updated |
| 90-42 | Release hardening 0.2: signed checksums (Sigstore/minisign), macOS Developer ID sign + notarize, Scorecard + branch protection, toolchain download verification, dependency vuln gate | SUP-04/07/10/11, BLD-09 | Signatures verify; Gatekeeper accepts notarized archive; Scorecard ≥ 7; lock/toolchain digest checks; critical vuln gate blocks |
| 90-43 | Packaging start: Homebrew tap + one Linux channel (AUR or apt/nix), completions/man pages installed, clean-container install tests, uninstall docs | BLD-06 | Clean container installs + runs `vault --version`/smoke; uninstall clean; signed/attested artifacts |
| 90-44 | XDG/embedded migrations + config env: binary works without external migrations, `XDG_*`/`VAULT_CONFIG`/`VAULT_MIGRATIONS_DIR` precedence, legacy fallbacks | BLD-07 | Empty-dir binary runs; XDG/env honored; legacy defaults work |
| 90-45 | Docs/accessibility start + maintainer scale-up: man pages, docs versioning plan, a11y checklist, second reviewer/maintainer, ADR/RFC process + first ADR, support policy draft | DX-10, COM-04, COM-05 | Man pages build; ADR log live; second reviewer named; governance/support docs drafted |

**Next-90 exit check (end week 13):** v0.1.2 and v0.1.3 released; **G1 signed and launch executed**; v0.2 substantially built (linux-arm64, Linux session cache, passwd/rekey, audit journal, bundle v1, workspace binding, benchmarks, audit procurement) with G2 at week 14 within reach. If a Batch A item slips, cut Batch C P2s first (shell integration, maintenance, docs/accessibility start); G1 cannot be signed with an open P0.

---

## Contributing to this roadmap

- **Pick work by gate and phase.** Issues must name a roadmap ID, its priority/effort, and its acceptance test. Do not start 0.2 while G1 is open; do not start broker implementation before G2's audit procurement.
- **PRs must include tests at the interface.** For every P0, the acceptance test from the tables above goes in the same PR (or a preceding test-first PR). Security-sensitive changes require the two-reviewer or recorded external reviewer rule.
- **Change the roadmap through an ADR/RFC.** Add a row to the relevant phase table only with a decision record (`docs/adr/ADR-XXXX-*.md`) for scope/priority/design changes; update this file and the full report when a gate or ID changes. Evidence beats opinion: link user feedback, benchmark, standards, or test result.
- **Never edit fixtures or weaken claims to make CI pass.** Fixture hash guard + docs-claims tests exist for a reason.
- **Report security issues privately** per `SECURITY.md`; do not open public issues for vulnerabilities.
- **Where the detail lives:** full report (executive summary, grounded current-state assessment, referenced findings synthesis with citations, D1–D12 deepening detail with deletion tests and dependency categories, phase deliverable tables with risk/mitigation columns, cross-cutting workstreams, milestones/timeline, KPIs, full risk register, decision log/ADR queue/open questions, claim matrix, appendices with finding→roadmap traceability, threat-model outline, local evidence index, and the complete source register). Research notes: `security_standards.md`, `codebase_architecture.md`, `market_landscape.md`, `product_dx_ecosystem.md`. Product specs: [`docs/product.md`](https://github.com/Akshay2642005/vault/blob/main/docs/product.md), [`docs/architecture.md`](https://github.com/Akshay2642005/vault/blob/main/docs/architecture.md), [`docs/testing.md`](https://github.com/Akshay2642005/vault/blob/main/docs/testing.md), [`docs/UPGRADE.md`](https://github.com/Akshay2642005/vault/blob/main/docs/UPGRADE.md), [`docs/specs/0001-vault-local-blood/`](https://github.com/Akshay2642005/vault/blob/main/docs/specs/0001-vault-local-blood/). Repository guide: [`AGENTS.md`](https://github.com/Akshay2642005/vault/blob/main/AGENTS.md).

**Bottom line:** no launch before **G1**, no agent broker before **G3**, and never sync/cloud/`get_secret`/telemetry. Harden Vault first; broker agents second. Everything else follows from those three lines.
