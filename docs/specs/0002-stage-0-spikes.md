# 0002. Stage 0 capability spikes

Date: 2026-12-29
Status: In Progress

## Summary

Stage 0 answers the capability questions in Blood 0.0.22 and SQLite that hold up the v0.1.1 trust work. Each spike ends in a short note with a `GO` or `NO GO` verdict, its evidence, and a fallback. The work lives in a separate probe workspace and changes no product package, migration, fixture, or workspace grant.

## Context

Vault is a local secrets manager written in Blood with a frozen SQLite schema and Go era crypto formats. Several designs for v0.1.1 and v0.1.2 rely on behavior that Blood 0.0.22 and its `sql.sqlite` package have not shown yet: transactions that roll back as one unit, a reliable snapshot of a live database, file modes that do not follow the user's umask, a child process that inherits the terminal and receives forwarded signals, JSON output, and keychain access without a secret in the command line.

The accepted specs for storage and the command line call for evidence on some of these points before implementation can settle. Without recorded evidence, later work would rediscover the same limits, and a wrong assumption could ship a partial transaction, a backup that misses committed WAL data, a world readable file, or a keychain item another app can read.

The roadmap places six spike tasks, 30-01 to 30-06, before v0.1.1 and makes gate G0 their exit condition. Those tasks own U-01 to U-08, U-11, signing feasibility under U-12, and fixture question Q-17. U-09, U-10, the audit budget part of U-12, U-13, and U-14 belong to later roadmap items and stay outside this spec.

## Requirements

### User stories

- As a Vault maintainer, I want every blocking capability question answered with a recorded verdict so that v0.1.1 work starts from evidence.
- As a reviewer, I want each verdict tied to a command, target, and result so that I can rerun it and check the claim.
- As a security reviewer, I want probes confined to temporary files, sentinel values, and a throwaway keychain so that Stage 0 cannot touch a real vault or the login keychain.
- As a future implementer, I want each verdict to name a fallback so that a `NO GO` still gives a route into design.
- As a CI maintainer, I want portable probes to run on both supported targets so that a dependency change cannot silently make a verdict stale.

### Acceptance criteria

**AC-1** The implementation changes no product code, schema, migration, fixture, or product workspace file. `packages/`, `migrations/`, `testdata/`, root `workspace.blood`, root `package.lock`, and `site/` are unchanged. New and edited files are limited to `spikes/`, `docs/spikes/`, `docs/adr/`, `docs/specs/`, `CHANGELOG.md`, and the CI workflow files required by AC-12.

**AC-2** `spikes/` is a standalone Blood workspace with its own `workspace.blood` and `package.lock`. It pins toolchain `0.0.22`, pins `sql`, `sql.sqlite`, and `bsqlite` at the same revisions as the root `package.lock`, is not a member of the root workspace, and runs after `blood pkg fetch` inside `spikes/` without importing a product package.

**AC-3** The U-01 probe shows on both supported targets that two inserts followed by a forced error leave no row behind on an in memory SQLite database and on a temporary file SQLite database. It also shows that a committed transaction persists and a rolled back transaction leaves no row. The note records the API used, the result of each required check, a verdict for U-01, and a fallback.

**AC-4** The U-02 and U-04 probe runs on both supported targets. For U-02 it creates a temporary WAL database, writes committed rows, keeps a source connection open, and tries both the Online Backup API and `VACUUM INTO`. For each route it records availability and, when available, takes a backup while the source stays open, restores the backup to a temporary copy, reopens it, runs `PRAGMA integrity_check`, and compares the restored rows with the source. The U-02 verdict is `GO` only when at least one named route passes every step. For U-04 the probe records the SQLite library version, the `foreign_keys` setting, foreign key enforcement, `secure_delete` behavior, and an FTS5 rebuild, with each check run before and after the backup restore. The note records the exact APIs or SQL and separate verdicts and fallbacks for U-02 and U-04.

**AC-5** The U-03 and U-11 probe runs on both supported targets under umask 022 and umask 077. It creates a temporary WAL database and records the mode of the primary file, `-wal`, `-shm`, a rollback journal when produced, a file written through `write_atomic`, and the output of every backup route available from U-02, naming the route for each output. It records what `write_atomic` does about mode and flushing, separating file data flush and directory entry flush and labeling each as runtime evidence, source inspection, or unverified. It gives the expected secure mode for each artifact, using 0600 for files and 0700 for directories unless a different value is recorded, separate verdicts and fallbacks for U-03 and U-11, and the list of every mode SEC-10 must set explicitly. It makes no crash durability claim without runtime evidence.

**AC-6** The U-05 and U-08 probe runs on both supported targets. It reports the available signatures for a child process with inherited stdio, waiting for exit, exact exit status, signal forwarding, and timeouts, plus the available test layers for process, signals, stdio, environment, clock, random, and files. Where the API permits, behavioral child checks cover inherited stdin, stdout, and stderr, a zero and a nonzero exit code, receipt and termination after a forwarded signal, a timeout, and child cleanup with no process left behind. Terminal inheritance is checked with a pseudo terminal or, when that is unavailable, recorded in the note as an unverified manual check. The note compares observed exit codes with the design rules for exact status and `128+N`, gives a fake port plan for each missing test layer, and gives separate verdicts and fallbacks for U-05 and U-08.

**AC-7** The U-06 probe reports whether `std.json` exists in the pinned toolchain and, when it does, exercises encoding and decoding of a small record on both supported targets. The note records the exact module and functions, a verdict for U-06, and a fallback.

**AC-8** The U-07 manual probe is a committed script that works only under a temporary `HOME` and a temporary directory, creates a throwaway keychain there, and uses one sentinel item. The script refuses the login keychain path and any path outside its temporary directory. It tests secret entry without a command line argument and the `-T` access control option. It defines a trusted helper signed with the probe signing identity and named in the item ACL, and an untrusted helper signed with a different identity or unsigned and not named in the ACL. The access cases cover the trusted helper and the untrusted helper at the same path, plus the trusted helper at a copied path. The note records the signing identity details (certificate identity or ad hoc status, Team ID when present, and bundle identifier), the expected prompt or denial for each access case, and the actual result. For `U-12 (signing)` the note records whether the helper can be signed and verified, whether the ACL stays bound to the signing identity, the exact macOS version and arm64 target the claim covers, and a separate verdict and fallback for `U-12 (signing)`. The note records the transcript, a verdict and fallback for U-07, and every NO GO that applies. `docs/adr/0004-keychain-access-control.md` records the keychain decision and is the accepted fallback ADR when U-07 or `U-12 (signing)` is `NO GO`. Safety tests point a test only `VAULT_PROBE_SECURITY_BIN` override at a fake `security` executable, use a fake `HOME` and canary paths for the login keychain and a path outside the temporary directory, and show that the script refuses the canary paths, leaves canary files unchanged, cleans up after a check error and after an interruption signal, and prints no secret or fixture value.

**AC-9** The fixture scan reads a committed manifest at `spikes/probes/fixtures/manifest.txt` that covers every file under `testdata/vault-v1/` recursively, sorted by relative path, with its `SHA-256` hash. At scan time it fails on a missing entry, an extra file, or a hash mismatch. It reads a committed text scope list at `spikes/probes/fixtures/text-scope.txt` that names every text table and column from `migrations/` and every text field in the fixture export files under `testdata/vault-v1/exports/`. It scans only those fields. Declared BLOB columns and non text values are excluded from `UTF-8` checks and counted by file and column. The scan opens copies in a temporary directory, reports counts of text bearing values that are not valid `UTF-8` by file and field, prints no fixture values, leaves the source fixtures unchanged, and records the source manifest hashes before and after. A safety test puts a unique invalid `UTF-8` value in a temporary copy and confirms that the output contains only counts and no value text. The note gives a verdict for Q-17 under the strict `UTF-8` rule and a fallback.

**AC-10** There are six spike notes at the paths named in Feature design and one G0 index at `docs/spikes/README.md`. Every scoped item (U-01 to U-08, U-11, `U-12 (signing)`, and Q-17) has one note section, one verdict (`GO` or `NO GO`), and one fallback. Each note states the claim and required checks from Feature design. The index links each row to its note and evidence, names the claim scope, observed targets, and unverified targets, and lists the deferred items. A `GO` appears only when every required check for the claim has outcome `supported` on every target in its claim scope; an `unsupported`, `unverified`, or partial capability gives `NO GO`. Every `NO GO` has an accepted fallback ADR merged and linked before its row closes. A target where the claim does not apply is listed out of scope and is not counted as missing evidence.

**AC-11** A versioned check registry at `spikes/probes/checks.txt` starts with `registry-version=1` and lists one row for each check and target with `check`, `target`, `probe`, and `unknown`. A supervisor at `spikes/probes/portable.blood` runs each registered child probe in a separate process and parses its single line result. The line grammar is `check=<name> target=<linux-x86_64|macos-arm64> outcome=<supported|unsupported|unverified> detail=<text>`, with fields in that order separated by one space and `detail` last. `check`, `target`, and `outcome` use only letters, digits, dot, underscore, and hyphen. `detail` is single line text where backslash, line feed, carriage return, and tab are escaped as `\\`, `\n`, `\r`, and `\t`. The supervisor derives the host target, rejects a line for another target, and requires every registered check for the host target exactly once. It exits 0 only when every check for the host target appears once with an allowed outcome, and exits nonzero on a crash, unknown check, duplicate line, target mismatch, or missing check. Harness tests cover all three outcomes, a target mismatch, an escaped detail, an unknown check, a missing check, a duplicate line, a crash, and temporary directory cleanup after a failed check.

**AC-12** `.github/workflows/ci-pr.yml` has a job named `g0-probes` that runs on every pull request and merge group with a matrix of `ubuntu-24.04` and `macos-15` and the check contexts `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)`. The job runs the local `.github/actions/setup-blood` action with version `0.0.22`, checks that `blood --version` reports `0.0.22`, runs `blood pkg fetch` with `spikes/` as the working directory, runs `blood test` in `spikes/`, and runs `blood run probes/portable.blood` in `spikes/`. Dependency fetch may use the network; probe execution makes no network requests. The job is listed in `pr-summary`, both named check contexts are required status checks on the default branch, and the existing CI checks stay green. If repository settings live outside the pull request, the pull request records the admin step and the G0 signoff confirms it.

**AC-13** `docs/spikes/README.md` has a G0 signoff section added in a later reviewed commit after the evidence commit. It names the evidence commit, the reviewer, and the date, and links to green `g0-probes` runs that had already completed for that evidence commit on both targets. It confirms that AC-1 to AC-12 hold, every scoped item has a closed verdict, every `NO GO` has an accepted fallback ADR linked, and the required check settings are active. It states that G0 passed.

## Options considered

- **Option 1: Dedicated probe workspace with CI evidence and recorded notes**
  - Pros: probes stay versioned with the repository, run on the same pinned toolchain in CI, and can be rerun by a reviewer. The product workspace and grants remain untouched, and each verdict has one evidence trail.
  - Cons: adds a second Blood workspace and lock to maintain, runs two more CI jobs on every pull request, and still needs a recorded manual transcript for the macOS keychain check.
- **Option 2: Probes inside the product workspace and test suite**
  - Pros: uses the existing workspace, setup action, and test helpers with no second lock.
  - Cons: puts probe code and dependencies inside product packages, makes the Stage 0 scope rule hard to verify, and can require product workspace or grant changes.
- **Option 3: One time manual investigation with notes only**
  - Pros: fastest route to written answers and needs no new workspace or CI job.
  - Cons: leaves no rerunnable evidence, cannot detect a capability change when the toolchain or dependency revisions move, and fails the roadmap goal of a harness skeleton in CI.

## Decision

**Chosen option**: Option 1: Dedicated probe workspace with CI evidence and recorded notes.

## Rationale

G0 is an evidence gate. Later work needs verdicts that a reviewer can trace to a command, a target, and a result, and that stay visible when the pinned toolchain moves. Keeping the probes outside the product workspace preserves the Stage 0 limit and gives each finding one home. The required CI job keeps the portable evidence from going stale without a signal, while the recorded manual transcript covers the one platform check that should not depend on a user's keychain in CI.

## Feature design

### Data model sketch

Each spike note starts with a metadata table:

| Field | Meaning |
| --- | --- |
| Roadmap task | The task ID from `docs/ROADMAP.md`, such as `30-01` |
| Date | The date the evidence was recorded |
| Toolchain | The Blood version, such as `0.0.22` |
| Commit | The commit whose probe code and dependencies produced the evidence |
| Claim scope | The targets the verdict applies to, using `linux-x86_64`, `macos-arm64`, or `both` |
| Targets observed | Supported targets in scope with evidence |
| Targets unverified | Supported targets in scope without evidence |
| Probe command | The command that produced the evidence |

Each scoped item section in a note then has a verdict table:

| Field | Meaning |
| --- | --- |
| Unknown | The roadmap item ID, such as `U-01`, `U-12 (signing)`, or `Q-17` |
| Claim | The claim from Claims and required checks |
| Verdict | Exactly `GO` or `NO GO` |
| Evidence | The result lines or transcript and where they were recorded |
| Fallback | The route to take when the capability is absent, changes, or has no evidence |
| Fallback ADR | Required for `NO GO`; a link to the accepted fallback ADR |

The six note files are:

- `docs/spikes/30-01-transactions.md` for U-01.
- `docs/spikes/30-02-sqlite.md` for U-02 and U-04.
- `docs/spikes/30-03-file-modes.md` for U-03 and U-11.
- `docs/spikes/30-04-process.md` for U-05 and U-08.
- `docs/spikes/30-05-keychain.md` for U-07 and `U-12 (signing)`.
- `docs/spikes/30-06-json-and-fixtures.md` for U-06 and Q-17.

`docs/spikes/README.md` is the G0 index. Its main table has one row for every scoped item (U-01 to U-08, U-11, `U-12 (signing)`, and Q-17) with these columns: Unknown, Task, Verdict, Evidence, Claim scope, Observed targets, Unverified targets, Fallback, and Fallback ADR. A short table below lists the deferred items U-09, U-10, the audit budget part of U-12, U-13, and U-14 with the roadmap area that owns each one. A target where a claim does not apply, such as `linux-x86_64` for the macOS keychain helper, is named as out of scope in the note and is not counted as a missing target.

Q-17 uses the fixed scan scope in AC-9 and a strict `UTF-8` claim. `GO` means the scan reports no text bearing value that is not valid `UTF-8` in the declared scope. `NO GO` means at least one is found, and its fallback states how strict decoding will handle the legacy value without lossy replacement.

### Claims and required checks

For an item to earn `GO`, every required check for its claim must have outcome `supported` on every target in its claim scope. An `unsupported`, `unverified`, or partial capability on any target in scope yields `NO GO` and a fallback. A target where the claim does not apply is outside the claim scope.

| Item | Claim | Required checks | Claim scope |
| --- | --- | --- | --- |
| U-01 | Transactions on memory and temporary file SQLite commit as one unit and roll back on error. | For each database kind: a committed transaction persists; a rolled back transaction removes both inserts; two inserts followed by a forced error leave no row. | both |
| U-02 | A verified route exists to back up a live WAL database while it stays open. | Try the Online Backup API and `VACUUM INTO`; at least one route must finish a live backup, restore to a temporary copy, reopen, run `PRAGMA integrity_check`, and show equal rows. Every route is reported. | both |
| U-04 | SQLite reports its version, enforces foreign keys, honors `secure_delete`, and can rebuild FTS5 data. | Version string; `foreign_keys` setting; foreign key enforcement; `secure_delete` behavior; FTS5 rebuild. Each runs before and after the U-02 restore. | both |
| U-03 | `write_atomic` applies the requested mode, reports flushing behavior, and supports owner only output. | `write_atomic` output mode at umask 022 and 077; file data flush and directory entry flush labeled as runtime evidence, source inspection, or unverified. | both |
| U-11 | Actual database, sidecar, journal, backup, and export modes are known under both umasks. | Mode of the primary file, `-wal`, `-shm`, rollback journal, `write_atomic` output, and every U-02 backup route at umask 022 and 077. | both |
| U-05 | A child process can inherit stdio, report exact status, forward signals, time out, and clean up. | Signatures and behavioral checks for inherited stdin, stdout, and stderr; zero and nonzero exit; forwarded signal receipt and termination; timeout; no leftover child. Terminal inheritance uses a pseudo terminal or a recorded manual check. | both |
| U-08 | Test layers exist for deterministic process and signal tests, or a fake port is planned. | List test layers for process, signals, stdio, environment, clock, random, and files; fake port plan for each missing layer. | both |
| U-06 | `std.json` exists and supports the needed encode and decode operations. | Presence in the pinned toolchain; encode and decode of a small record. | both |
| U-07 | Keychain access works without an argv secret and can bind access to a signing identity under no FFI. | Throwaway keychain and sentinel; no argument secret entry; `-T` ACL; trusted and untrusted helpers at one path and a trusted helper copy at another path; expected prompts or denials; fake `security` canary tests. | macos-arm64 |
| U-12 (signing) | The helper can be signed and verified, and the ACL stays bound to that signing identity. | Signing identity recorded; codesign verification succeeds; trusted access still works and untrusted access fails; claim names the exact macOS version. | macos-arm64 |
| Q-17 | Text fields in the fixed fixture scope are valid `UTF-8`. | Fixed recursive manifest with `SHA-256`; committed text scope; BLOB columns excluded and counted; no invalid `UTF-8` value in the text scope. | both |

### State transitions

| From | To | Trigger |
| --- | --- | --- |
| Open | `GO` | Every required check for the claim has outcome `supported` on every target in the claim scope, and the reviewer accepts the verdict. |
| Open | `NO GO` | Any required check has `unsupported`, `unverified`, or partial capability on a target in the claim scope. The fallback names the route to use. |
| `NO GO` | Closed | An accepted fallback ADR is merged and linked from the note and the G0 index. |
| `GO` | Closed | The note, fallback for future change, and G0 index row are complete. |

G0 signs off only when every scoped item is closed. A `GO` may still name a fallback for a later capability change, and it does not need a fallback ADR unless the verdict becomes `NO GO`.

### API surface

| Surface | Kind | Contract |
| --- | --- | --- |
| `spikes/workspace.blood`, `spikes/package.lock` | Workspace | Standalone workspace pinned to toolchain `0.0.22` and the root `sql`, `sql.sqlite`, and `bsqlite` revisions. No root member or grant changes. |
| `spikes/probes/checks.txt` | Check registry | Starts with `registry-version=1` and lists one row for each check and target with `check`, `target`, `probe`, and `unknown`. |
| `spikes/probes/portable.blood` | Supervisor entrypoint | Run from `spikes/` as `blood run probes/portable.blood`. Runs every registered child probe for the host target in a separate process, checks the result line against the registry and host target, and exits nonzero on a crash, unknown check, duplicate line, target mismatch, or missing check. |
| `spikes/probes/checks/*.blood` | Child probes | One probe per check or check group. Each prints one result line in the grammar from AC-11 and makes no network request. |
| `blood test` in `spikes/` | Harness tests | Tests the registry, parser and escaping, target validation, outcome rules, crash detection, cleanup, and safety cases named in this spec. |
| `spikes/probes/fixtures/manifest.txt`, `spikes/probes/fixtures/text-scope.txt` | Fixture scan scope | Recursive file manifest with `SHA-256` hashes, sorted by relative path, and the fixed list of text tables, columns, and export fields to scan. |
| `spikes/manual/keychain.sh` | Manual probe | Creates a throwaway keychain under a temporary directory with a temporary `HOME`, uses a sentinel item, runs the trusted and untrusted access cases, prints the observations, and deletes the keychain on exit. Refuses the login keychain path and any path outside that temporary directory. |
| `g0-probes` in `.github/workflows/ci-pr.yml` | CI job | Runs on `ubuntu-24.04` and `macos-15` for every pull request and merge group. Uses the local setup action with version `0.0.22`, checks the version, fetches the `spikes/` lock, runs `blood test`, and runs the supervisor. Joins `pr-summary`; both named matrix check contexts are required status checks. |
| `docs/spikes/*.md`, `docs/spikes/README.md` | Records | Six spike notes and one G0 index with the metadata, claim, verdict, fallback, and signoff fields described above. |
| `docs/adr/0004-keychain-access-control.md`, other `docs/adr/*.md` | Decisions | Draft keychain decision and one accepted fallback ADR for every `NO GO` whose route is not already ADR-0004. |

The result line grammar is defined in AC-11. `supported` means the check ran and the capability was present. `unsupported` means the check ran and the capability was absent or refused. `unverified` means the check could not observe the target and gives the reason in `detail`. Values in `detail` are single line plain text and never contain a secret or fixture value.

### Value sourcing

| Value | Source |
| --- | --- |
| Supported targets and CI runner labels | The build matrix in `.github/workflows/release.yml`: `ubuntu-24.04` for `linux-x86_64` and `macos-15` for `macos-arm64`. |
| Toolchain pin `0.0.22` | Root `workspace.blood` and `package.lock`. |
| Root dependency revisions for `sql`, `sql.sqlite`, and `bsqlite` | Root `package.lock`. |
| Scoped and deferred item IDs, task IDs, and ADR number for keychain | `docs/ROADMAP.md`. |
| Fixture location and the rule against opening fixtures in place | `testdata/vault-v1/` and `AGENTS.md`. |
| Fixture manifest and text scope | A recursive listing of `testdata/vault-v1/` and the schema and export definitions in `migrations/` and the fixture export files, committed once under `spikes/probes/fixtures/`. |
| Automated probe environment switches | `AGENTS.md`: `VAULT_NO_KEYCHAIN=1` and `VAULT_NO_TOUCH_ID=1` for automated runs. |
| Probe result lines and manual transcript | Standard output from `blood run probes/portable.blood` on each CI target, or from `spikes/manual/keychain.sh` run by hand. |
| macOS version recorded in the keychain note | The manual probe host, from `sw_vers -productVersion`. |
| Signing identity details recorded in the keychain note | The test identity used by `spikes/manual/keychain.sh` on the manual macOS host: certificate identity or ad hoc status, Team ID when present, and bundle identifier. |
| Evidence commit for the signoff | The commit hash from `git rev-parse HEAD` at the evidence commit. |
| Reviewer and date for notes and signoff | The implementation pull request reviewer and the system date. |
| CI run links for the signoff | Completed `g0-probes` workflow runs for the evidence commit on both targets. |

### Key invariants

- Every scoped item (U-01 to U-08, U-11, `U-12 (signing)`, and Q-17) has one verdict and one fallback. The note and the G0 index agree on both.
- A `GO` requires every required check to be `supported` on every target in the claim scope. A missing or `unsupported` capability in scope is `NO GO`; a target outside the claim scope is named as out of scope.
- Every `NO GO` has an accepted fallback ADR merged before its row closes. ADR-0004 serves that role for U-07 and `U-12 (signing)`.
- Probe execution runs offline and deterministically, with temporary paths, sentinel data, and cleanup on success, failure, and interruption. Dependency fetch during workspace setup may use the network with versions fixed by `spikes/package.lock` and the pinned setup action.
- No probe opens a fixture in place, touches a real vault path, or addresses the login keychain.
- No secret or fixture value appears in probe output, notes, transcripts, or CI logs. The fixture scan prints counts only.
- A green `g0-probes` job means every check produced an allowed outcome and the harness passed. It does not mean the verdicts are `GO`.
- Root `workspace.blood`, root `package.lock`, product packages, migrations, fixtures, and the site stay unchanged.

### Security model

The probes protect the user's login keychain, real vault files, real secrets, and the source fixtures. Automated probes use temporary directories and sentinel values, set `VAULT_NO_KEYCHAIN=1` and `VAULT_NO_TOUCH_ID=1`, and never read paths under the user's vault or config directories. CI runs them on fresh runners. Dependency setup may fetch pinned revisions from the network; probe execution makes no network requests.

The keychain probe runs only by hand on macOS arm64. It creates a throwaway keychain under a temporary directory with a temporary `HOME`, passes that keychain path explicitly to every `security` call, uses one sentinel item, prints a transcript that contains no real secret, and deletes the keychain on success, failure, and interruption signal. It refuses the login keychain path and any path outside its temporary directory. It runs a trusted helper and an untrusted helper at the same path and a trusted helper copy at another path to record positive access, denial, and prompts. A test only `VAULT_PROBE_SECURITY_BIN` override lets safety tests use a fake `security` executable, a fake `HOME`, and canary paths to prove refusal, unchanged canaries, cleanup, and silent output without touching a real keychain. The fixture scan copies fixtures to a temporary directory, opens only the copies, checks the fixed manifest, scans only the committed text scope, excludes and counts BLOBs, prints counts only, and deletes the copies on exit.

The remaining risks are that the manual keychain transcript is not rerun automatically by CI and that its verdict covers only the recorded macOS version. The note records the macOS version and any signing or access control behavior left unverified, and a later macOS change can make the keychain verdict stale. Flushing findings without runtime evidence are labeled as source inspection or unverified, and no crash durability claim rests on them.

### Configuration required

- A standalone `spikes/workspace.blood` with toolchain `0.0.22` and a `spikes/package.lock` that pins the same `sql`, `sql.sqlite`, and `bsqlite` revisions as the root lock.
- The `g0-probes` CI job in `.github/workflows/ci-pr.yml` on the existing `ubuntu-24.04` and `macos-15` runner labels, running the local `.github/actions/setup-blood` action with version `0.0.22` and a version check.
- Both matrix check contexts `g0-probes (ubuntu-24.04)` and `g0-probes (macos-15)` enabled as required status checks on the default branch. If that setting is outside the pull request, the admin step is recorded in the pull request and confirmed in the G0 signoff.
- Network access for dependency setup only. Probe execution makes no network requests.
- No new repository secrets, environment variables, or product configuration.
- A macOS arm64 host with `/usr/bin/security`, `/usr/bin/codesign`, and a test signing identity for the manual keychain probe.

### Critical test scenarios

| Scenario | Covers |
| --- | --- |
| Harness tests cover the check registry, escaped detail, target mismatch, unknown check, missing check, duplicate line, and crash exit. | AC-11 |
| Harness test fails a check and confirms its temporary directory is removed. | AC-11 |
| U-01 forced error leaves no row on memory and temporary file SQLite; commit persists and rollback leaves no row on both targets. | AC-3 |
| U-02 tries both backup routes on a live WAL database with the source open, restores to a temporary copy, reopens, passes `integrity_check`, and compares rows; U-04 checks version, `foreign_keys`, foreign key enforcement, `secure_delete`, and FTS5 rebuild before and after. | AC-4 |
| U-03 and U-11 record every mode under umask 022 and 077, name each backup route, label flushing as runtime evidence, source inspection, or unverified, and list every mode SEC-10 must set with its expected secure value. | AC-5 |
| U-05 and U-08 run behavioral child checks for inherited stdio, exact exit status, forwarded signal receipt and termination, timeout, and cleanup; terminal inheritance uses a pseudo terminal or a recorded manual check; fake ports cover missing test layers. | AC-6 |
| U-06 check records whether `std.json` is present and exercises encode and decode when present. | AC-7 |
| Keychain script runs against only a temporary keychain and sentinel, records trusted and untrusted access cases and prompts, signs and verifies the helper, records the macOS version, deletes the keychain, and prints no secret. | AC-8 |
| Keychain safety tests use a fake `security`, fake `HOME`, and canary paths to prove refusal, unchanged canaries, cleanup after an error and an interruption signal, and silent output. | AC-8 |
| Fixture scan fails on a manifest mismatch, scans only the committed text scope, excludes and counts BLOBs, prints counts only, passes a sentinel value safety test, and hashes match before and after. | AC-9 |
| G0 index has one row for every scoped item including `U-12 (signing)`, and every `NO GO` has an accepted fallback ADR linked. | AC-10 |
| Pull request triggers `g0-probes` with the version check, `blood test`, and supervisor on both runners, lists both check contexts in `pr-summary`, and keeps existing checks green. | AC-12 |
| Signoff is in a later reviewed commit, names the evidence commit and reviewer, links completed green CI runs, and confirms settings and fallback ADRs. | AC-13 |
| File change check shows no product code, migration, fixture, root workspace, root lock, or site change. | AC-1 |

## Build plan

AGENTS.md does not record a build approach, so this plan assumes Tracer Bullet. Each task carries one probe from workspace code through evidence and its note, and the shared runner and CI job come first.

1. **Open the probe path with U-01.** Create the standalone `spikes/` workspace manifest and lock with the root dependency revisions. Add the versioned check registry, supervisor, child probe layout, result line parser and escaping, host target validation, temporary directory helpers, and harness tests. Implement the U-01 transaction probe for memory and temporary file SQLite. Add the `g0-probes` job to `.github/workflows/ci-pr.yml` and `pr-summary` using the local setup action with a version check, `blood pkg fetch` in `spikes/`, `blood test`, and the supervisor. Record the admin step for the two named required checks and confirm a pull request runs both targets. Write `docs/spikes/30-01-transactions.md` with the verdict and fallback. satisfies **AC-2, AC-3, AC-11, AC-12**
2. **Probe SQLite capabilities for U-02 and U-04.** Add portable checks for a live WAL workload with committed rows, both backup routes with the source open, restore to a temporary copy, reopen, `PRAGMA integrity_check`, row comparison, SQLite version, `foreign_keys`, foreign key enforcement, `secure_delete`, and FTS5 rebuild before and after the restore. Write `docs/spikes/30-02-sqlite.md` with separate verdicts and fallbacks for U-02 and U-04. satisfies **AC-4**
3. **Probe file modes and atomic write for U-03 and U-11.** Add portable checks at umask 022 and 077 for the primary database, WAL, SHM, journal, `write_atomic` output, and each available U-02 backup route. Record file data and directory entry flushing as runtime evidence, source inspection, or unverified, list expected secure modes, and write `docs/spikes/30-03-file-modes.md` with separate verdicts, fallbacks, and the modes SEC-10 must set. satisfies **AC-5**
4. **Probe process and test APIs for U-05 and U-08.** Add signature checks and behavioral child checks for inherited stdio, exact exit status, signal forwarding and termination, timeout, and cleanup, with a pseudo terminal or recorded manual check for terminal inheritance. List the available test layers and fake ports. Write `docs/spikes/30-04-process.md` with separate verdicts and fallbacks. satisfies **AC-6**
5. **Probe JSON support for U-06.** Add a portable check that reports whether `std.json` exists and exercises encode and decode when present. Write the U-06 section of `docs/spikes/30-06-json-and-fixtures.md` with the verdict and fallback. satisfies **AC-7**
6. **Scan fixtures for Q-17.** Commit the recursive `SHA-256` manifest and the text scope list, add the scan over temporary copies with BLOB exclusion and count only output, add the sentinel value safety test, compare source hashes before and after, and add the Q-17 section to `docs/spikes/30-06-json-and-fixtures.md` with its verdict and fallback. satisfies **AC-9**
7. **Probe the keychain for U-07 and U-12 (signing).** Add `spikes/manual/keychain.sh` with the throwaway keychain, sentinel item, no argument secret entry checks, `-T` checks, trusted and untrusted principals, copied helper path, and deletion on exit. Add safety tests with a fake `security`, fake `HOME`, canary paths, error cleanup, and interruption cleanup. Run the probe by hand on macOS arm64, record the transcript, signing identity, macOS version, and signing feasibility for `U-12 (signing)`, write `docs/spikes/30-05-keychain.md` with separate verdicts and fallbacks, and draft `docs/adr/0004-keychain-access-control.md`. satisfies **AC-8**
8. **Close the G0 index and signoff.** Merge the evidence and every accepted fallback ADR first. Write `docs/spikes/README.md` with one row for every scoped item, including `U-12 (signing)`, and the deferred list. Verify the file change limit, fixture hashes, green CI runs, required check settings, and accepted fallback ADRs. In a later reviewed commit, add the signoff naming the evidence commit, reviewer, date, and completed CI links. satisfies **AC-1, AC-10, AC-13**

## Consequences

### Positive

- v0.1.1 and v0.1.2 designs get recorded verdicts with rerunnable evidence and a fallback for every weak point.
- The claims and required checks make every verdict testable against named evidence.
- The probe workspace isolates experimental code and dependencies from the product packages.
- The required CI job catches toolchain drift and gives reviewers a single place to check both supported targets.
- The keychain decision and the signing feasibility answer have a draft ADR before SEC-01, SEC-02, and SEC-03 implementation begins.

### Negative / tradeoffs

- The repository gains a second Blood workspace, lock, and CI job to maintain.
- Two extra CI jobs run on every pull request, including changes that do not touch probes.
- The macOS keychain evidence depends on a manual transcript, covers only the recorded macOS version, and can go stale without a CI failure.
- Six notes and the G0 index need updates when a verdict changes or a dependency revision moves.
- The keychain tests need a test signing identity and more setup than the other probes.

### Neutral

- No user facing command, schema, migration, or product behavior changes in Stage 0.
- The G0 index and ADR-0004 remain project records after the gate closes.

## Follow-up

- [ ] Carry U-09, U-10, the audit budget part of U-12, U-13, and U-14 into the roadmap items that own them.
- [ ] Turn draft `docs/adr/0004-keychain-access-control.md` into the accepted design for SEC-01, SEC-02, and SEC-03.
- [ ] Move each fallback into the v0.1.1 or v0.1.2 task that uses it.
- [ ] Rerun the portable probes and update the notes and G0 index when the Blood toolchain or SQLite dependency revisions change, and rerun the keychain probe when the covered macOS version changes.
- [ ] Decide after G1 whether to retire the `spikes/` workspace and the `g0-probes` job once product tests cover the findings.
