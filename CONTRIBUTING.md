# Contributing to Vault

Vault is a local secrets manager written in Blood. Keep changes small, local, and tested.

## Development

Use Blood 0.0.22 and Node 22 for the site.

```sh
blood check
blood test
blood lint
```

For the site:

```sh
cd site
npm ci
npm run check
npm run build
```

## Pull requests

- Explain the problem and the smallest change that fixes it.
- Add or update tests for behavior changes.
- Do not include real secrets, real vault files, or personal data.
- Keep docs and site claims matched to tested behavior.
- Follow the threat model and compatibility policy.

## Commit style

Use Conventional Commits, such as `security:`, `fix:`, or `docs:`.
