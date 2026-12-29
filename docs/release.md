# Release runbook

Vault releases are made from a reviewed commit on `main` after required checks pass.

1. Update `packages/vault/package.blood`, `packages/vault/src/main.blood`, `packages/ui/src/help.blood`, `README.md`, `CHANGELOG.md`, and site version references to the new version.
2. Move the `CHANGELOG.md` `Unreleased` notes under the version heading with the release date.
3. Open a pull request. Wait for check, lint, test, build, both `g0-probes` targets, doc-claims, and secret-scan to pass.
4. Create and push an annotated tag `vX.Y.Z` on the reviewed commit.
5. Release workflow builds both targets, asserts package version against the tag, smoke tests the binary, and waits for approval on the protected `release` environment.
6. A reviewer approves the publish job. Release notes come from the matching `CHANGELOG.md` section and the release is marked prerelease for 0.x versions.
7. Verify the release page, checksums, and `curl` install on a clean temp directory.
8. Run the fixture guard and `scripts/smoke.sh` on the published artifact.

The release environment requires reviewer approval. Tag creation and workflow changes require the CODEOWNERS reviewer.
