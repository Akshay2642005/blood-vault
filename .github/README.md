# CI and Automation

This repository uses GitHub Actions for checks, security scans, and releases.

## Change detection

`.github/change-detection.yml` maps changed paths to components. It skips CI for docs-only and tooling-only changes, reports matched components, and runs the Blood workspace jobs when the vault or one of its packages changes.

The component map includes `vault` as the deployable library and CLI, one component per Blood package under `packages/`, `fixtures`, and `ci`. Add new packages to both `workspace.blood` and this map.

## Workflows

- `ci-pr.yml`: pull request and merge group checks, package change detection, Blood check, lint, test, build, smoke, dependency review, and secret scan.
- `build.yml`: main branch build with change detection, smoke test, build manifest, and provenance attestation.
- `security.yml`: workspace guard, filesystem scan, secret scan, scorecard, and SBOM.
- `nightly-audit.yml`: nightly workspace check, test, build, and smoke run.
- `release.yml`: tag-driven multi platform binary release with `vault`, `migrations/`, `install.sh`, and checksums.
- `go-legacy.yml` was removed with the Go implementation.

## Actions

- `detect-changes`: resolves the diff range, applies labels and short-circuits, and emits a component matrix.
- `setup-blood`: installs the pinned Blood toolchain.

## Scripts

- `.github/scripts/ci/guard-workspace.mjs`: checks workspace manifests, package boundaries, test files, lint config, and forbidden dependencies.
- `.github/scripts/ci/smoke.sh`: checks the built binary version, help, completion, and no config creation.
- `.github/scripts/ci/build-manifest.mjs`: writes the build manifest attached to CI artifacts.
