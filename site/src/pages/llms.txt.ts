import type { APIRoute } from "astro";
import releaseData from "../data/releases.json";

const latest = releaseData.latest;
const linuxAsset = latest.assets.find((asset) => asset.name.includes("linux"));
const darwinAsset = latest.assets.find((asset) =>
  asset.name.includes("darwin"),
);
const assetList = latest.assets.map((asset) => `\`${asset.name}\``).join(", ");

const body = `# Vault

> Vault is a local-first secrets manager written in Blood. It stores projects, environments and encrypted secrets in one SQLite file, with optional local SQLite backup and restore. There is no network, sync, telemetry, or Postgres support.

Important: Blood crypto libraries are pre-alpha and unaudited. Treat Vault as a local development tool, not a production security boundary.

## Install

Prebuilt binaries are available for Linux x86_64 and macOS arm64. macOS Intel is not supported for prebuilt binaries because Blood has no prebuilt Darwin x86_64 toolchain.

Installer (the site serves HTML to browsers and the raw script to curl):

    curl -fsSL https://blood-vault.pages.dev/install | sh

Explicit installer endpoint:

    curl -fsSL https://blood-vault.pages.dev/install.sh | sh

Pin a release (current: ${latest.tag}):

    curl -fsSL https://blood-vault.pages.dev/install | sh -s -- --version ${latest.version}

The script installs the \`vault\` binary to \`~/.local/bin\` and migrations to \`~/.local/share/vault/migrations\`. Review \`install.sh\` before running it. After install, verify \`vault --version\` prints \`${latest.version}\`.

If you already have a vault file on this machine:

    vault register
    vault unlock
    vault lock

## Quick start

    vault init
    vault project create myapp
    vault set myapp/development/API_KEY --type api_key --tags backend,api
    vault get myapp/development/API_KEY
    vault get myapp/development/API_KEY --show
    vault list myapp/development
    vault rotate myapp/development/API_KEY --length 32
    vault search API_KEY
    vault show myapp
    vault diff myapp/development myapp/staging

Environment aliases normalize \`dev\` to \`development\`, \`stage\` to \`staging\`, and \`prod\` to \`production\`. Command aliases: \`ls\`, \`pr\`, \`rm\`, \`find\`. Values are masked (\`**********\`) by default; only \`get --show\` and the child environment of \`vault run\` reveal them.

## Commands

- \`init\` — initialize a new vault
- \`register\` — disabled; session caching is off
- \`unlock\` — verify the master password for this run only
- \`lock [--forget]\` — clear legacy Keychain items
- \`set <project>/<env>/<key>\` — set a secret; the value is prompted (\`--type\`, \`--tags\`, \`--expires-in\`, \`--rotate-after\`)
- \`get <project>/<env>/<key>\` — show a secret (masked; \`--show\`, \`--json\`)
- \`list [project[/env]]\` — list projects, environments, or secrets
- \`delete <project>/<env>/<key>\` — delete a secret
- \`project <create|list|delete> ...\` — manage projects
- \`version <project>/<env>/<key>\` — show secret version history
- \`rotate <project>/<env>/<key>\` — rotate a secret value
- \`import <project>/<env> <file>\` — import env, JSON or YAML
- \`export <project>/<env> -o <file>\` — export env, JSON or YAML (\`--mask\`)
- \`run <project>/<env> -- <cmd...>\` — run a command with secrets in its env (\`--dry-run\`)
- \`search <query>\` — search secret metadata
- \`show [project]\` — local dashboard
- \`diff <project>/<env1> <env2>\` — compare secret metadata
- \`backup [-o <file|dir>]\` — consistent local SQLite backup
- \`meta <project>/<env>/<key>\` — edit secret metadata without a value
- \`upgrade --check | --apply\` — inspect or apply explicit format upgrade
- \`restore <file> --force\` — restore from backup
- \`completion <shell>\` — bash, zsh, fish, powershell
- \`help\` — help

Global flags: \`--config <file>\`, \`--color <auto|always|never>\`, \`--no-color\`, \`--help/-h\`, \`--version/-V\`.

Exit codes: 0 success/help/version/completion/empty list or search/dry run; 1 runtime, lookup, configuration or input failure; 2 usage error; \`vault run\` returns the child status or 128 plus signal number.

## Configuration

Default config: \`~/.config/vault/config.yaml\` (override with \`--config FILE\`). Only SQLite is supported.

    storage:
      primary:
        type: sqlite
        path: ~/.local/share/vault/vault.db
      backup:
        type: sqlite
        path: ~/.local/share/vault/vault.backup.db

Legacy flat keys \`storage.type\` and \`storage.path\` still override the primary path. \`VAULT_MIGRATIONS_DIR\` changes the migrations directory. Keychain/Touch ID testing flags: \`VAULT_NO_KEYCHAIN=1\`, \`VAULT_NO_TOUCH_ID=1\`.

## Releases and artifacts

- Release ${latest.tag}: ${latest.htmlUrl}
- Assets: ${assetList}
- Each archive contains \`vault\`, \`install.sh\`, \`README.md\`, and \`migrations/\`.
- SHA-256 Linux: ${linuxAsset?.sha256 ?? "see SHA256SUMS"}
- SHA-256 macOS arm64: ${darwinAsset?.sha256 ?? "see SHA256SUMS"}
- Verify with \`sha256sum -c SHA256SUMS\` (Linux) or \`shasum -a 256 -c SHA256SUMS\` (macOS).

## Documentation

- Landing: https://blood-vault.pages.dev/
- Docs home: https://blood-vault.pages.dev/docs
- Installation: https://blood-vault.pages.dev/docs/start/installation
- Quick start: https://blood-vault.pages.dev/docs/start/quickstart
- Projects and secrets: https://blood-vault.pages.dev/docs/guides/projects-and-secrets
- Import and export: https://blood-vault.pages.dev/docs/guides/import-export
- Run a command: https://blood-vault.pages.dev/docs/guides/run
- Unlock and Keychain: https://blood-vault.pages.dev/docs/guides/unlock-and-keychain
- Backup and restore: https://blood-vault.pages.dev/docs/guides/backup-and-restore
- Command reference: https://blood-vault.pages.dev/docs/reference/commands
- Configuration: https://blood-vault.pages.dev/docs/reference/configuration
- Environment and exit codes: https://blood-vault.pages.dev/docs/reference/environment
- Architecture: https://blood-vault.pages.dev/docs/internals/architecture
- Security: https://blood-vault.pages.dev/docs/internals/security
- Compatibility: https://blood-vault.pages.dev/docs/internals/compatibility
- Testing: https://blood-vault.pages.dev/docs/internals/testing
- Upgrading from Go Vault: https://blood-vault.pages.dev/docs/upgrading
- FAQ: https://blood-vault.pages.dev/docs/faq
- Artifacts: https://blood-vault.pages.dev/artifacts
- Changelog: https://blood-vault.pages.dev/changelog
- Roadmap: https://blood-vault.pages.dev/roadmap

## Source

Repository: https://github.com/Akshay2642005/vault (MIT License). Clone and build with Blood 0.0.22, Clang 16+, and SQLite FTS5 via \`sql.sqlite\`:

    git clone https://github.com/Akshay2642005/vault.git
    cd vault
    blood check
    blood test
    blood build vault.main -o ./vault

Tests: 39 Blood tests passing. Workspace: 9 packages (\`domain\`, \`crypto\`, \`config\`, \`auth\`, \`store\`, \`sqlite\`, \`ui\`, \`cli\`, \`vault\`). Existing Go-era vault databases open without migration; schema version 1 is preserved.
`;

export const GET: APIRoute = () =>
  new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
