# 30-05 Keychain and helper signing (U-07, U-12 signing)

| Field | Value |
|---|---|
| Roadmap task | 30-05 |
| Date | 2026-12-29 |
| Toolchain | Blood 0.0.22 |
| Commit | working tree on 2026-12-29 |
| Claim scope | `macos-arm64` only for U-07 and U-12 signing; audit budget for U-12 is deferred |
| Targets observed | `macos-arm64` (macOS 26.6.2) |
| Targets unverified | out of scope for this claim: `linux-x86_64`; no keychain probe there |
| Probe command | `cd spikes && sh manual/keychain.sh probe` and `sh manual/keychain.sh safety-tests` |

## Observed transcript

```text
macOS version: 26.6.2
target arch: arm64
throwaway keychain under /var/folders/.../T//vault-g0-keychain.5BdYxG
throwaway keychain created and unlocked
no-argv add attempt exit=2
helper codesign verify exit=0
helper signing details:
Identifier=helper-555549442e3302666bdf436ca9dfaade93156fc7
Signature=adhoc
TeamIdentifier=not set
ACL add with trusted helper exit=0
trusted helper same path exit=0 output=read ok len=24
trusted helper copied path exit=0 output=read ok len=24
untrusted unsigned helper same path exit=3 output=read status=-128
throwaway keychain deleted
```

The probe ran only under a temporary home and temporary directory. It used a throwaway keychain with a dummy probe password that is not a system or login password. It refused the login keychain path and paths outside the temporary directory. The safety test uses `VAULT_PROBE_SECURITY_BIN`, a fake `HOME`, a fake `security`, canary paths, an error case, and an interruption signal. `sh manual/keychain.sh safety-tests` printed `safety-tests ok` and the committed Blood test in `spikes/probes/keychain_tests.blood` passed.

## Verdicts

| Unknown | Claim | Verdict | Evidence | Fallback | Fallback ADR |
|---|---|---|---|---|---|
| U-07 | Keychain access control works for a local secret helper under no FFI, with a no argv secret entry path and `-T` ACL | NO GO | No argv entry failed: `security add-generic-password ... -w` as the final option returned exit 2 without storing an item. `-T` ACL works for a signed helper: `ACL add with trusted helper exit=0`; trusted helper at same path and copied path both exited 0 and read the item; unsigned helper at the same path exited 3 with `read status=-128`. The no argv path does not exist in `/usr/bin/security` 26.6.2. | Do not store the master key or session key in Keychain by default. Remove `-A` and never pass a secret in argv. Keep session keys in process memory and ask the user on the terminal. Revisit Keychain storage only with a signed helper and a no argv entry mechanism that is actually tested; until then keep Keychain caching off. | [ADR-0004 draft](../adr/0004-keychain-access-control.md) |
| U-12 (signing) | A helper can be signed, verified, and bound to an ACL on macOS arm64 | GO | On `macos-arm64` macOS 26.6.2: helper C binary signed ad hoc; `codesign --verify --strict` exit 0; signing identity `Identifier=helper-555549442e3302666bdf436ca9dfaade93156fc7`, `Signature=adhoc`, `TeamIdentifier=not set`. `security add-generic-password -T helper` exit 0. Trusted helper at same path and a copied path read the item (exit 0, 24 bytes). Unsigned helper compiled at the same path was denied (exit 3, status -128). ACL is bound to the signed code identity, not to the path alone. | An ad hoc signature changes whenever the helper is rebuilt, and it has no Team ID. For shipping helpers, require a stable code signing identity and re run this probe with that identity; keep the ad hoc form for local probes only. If no stable identity is available, keep Keychain caching disabled as the fallback in ADR-0004. | not needed; GO fallback is stated |

## Case matrix

| Case | Expected | Actual |
|---|---|---|
| Trusted signed helper at the enrolled path | Reads the sentinel item without a system password prompt | Exit 0, read 24 bytes |
| Trusted signed helper copied to another path | Same signed code identity is trusted | Exit 0, read 24 bytes |
| Untrusted unsigned helper at the enrolled path | Prompt or denial, no secret returned | Exit 3, status -128 in the noninteractive transcript; no secret returned |
| No argv item add | Item stored without a secret argument | Exit 2, not supported by `/usr/bin/security` on 26.6.2 |
