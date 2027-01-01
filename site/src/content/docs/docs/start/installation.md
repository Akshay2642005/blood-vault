---
title: "Installation"
description: "Install Vault on Linux x86_64 or macOS arm64 with install.sh, pin a release version, verify release checksums, or build from source using Blood 0.0.22."
---

Vault ships prebuilt release archives for **Linux x86_64** and **macOS arm64 (Apple Silicon)**. The installer places the `vault` binary in `~/.local/bin` and the SQL migrations in `~/.local/share/vault/migrations`.

## Requirements

For prebuilt installs, you only need `curl`, `tar`, and a POSIX shell.

To build from source you need:

- Blood toolchain **0.0.22**, pinned by `workspace.blood`
- Clang **16 or newer** for native builds
- SQLite **FTS5** support through the Blood `sql.sqlite` package

## Install a prebuilt binary

```sh
curl -fsSL https://blood-vault.pages.dev/install | sh
```

The same script is available from GitHub:

```sh
curl -fsSL https://raw.githubusercontent.com/Akshay2642005/vault/main/install.sh | sh
```

Pin a specific release:

```sh
curl -fsSL https://blood-vault.pages.dev/install | sh -s -- --version 0.1.2
```

or with the environment variable:

```sh
curl -fsSL https://blood-vault.pages.dev/install | VAULT_VERSION=0.1.2 sh
```

Release `v0.1.2` is published at <https://github.com/Akshay2642005/vault/releases/tag/v0.1.2> with these assets:

| Asset | Platform |
|---|---|
| `blood-vault-linux-x86_64.tar.gz` | Linux x86_64 |
| `blood-vault-darwin-arm64.tar.gz` | macOS arm64 |
| `SHA256SUMS` | Checksums for both archives |

### What install.sh does

1. Rejects unsupported operating systems, architectures, and target pairs. `darwin-x86_64` fails with a message that no prebuilt Blood toolchain exists and that you must install on Apple Silicon or build from source.
2. Resolves the latest release from the GitHub API unless a version is given, then downloads `blood-vault-<target>.tar.gz` and `SHA256SUMS` from the release download base.
3. Verifies the SHA-256 checksum when `SHA256SUMS` contains an entry for the archive. A mismatch aborts the install.
4. Checks that the archive contains `vault` and a `migrations/` directory.
5. Installs the binary with mode `0755` to `$VAULT_INSTALL_DIR/vault` (default `~/.local/bin/vault`).
6. Replaces `$VAULT_SHARE_DIR/migrations` (default `${XDG_DATA_HOME:-~/.local/share}/vault/migrations`) with the archive migrations.
7. Prints a `PATH` hint if the install directory is not already on `PATH`.

Add the install directory to your shell configuration if needed:

```sh
export PATH="$HOME/.local/bin:$PATH"
```

Verify the install:

```sh
vault --version
vault --help
```

`vault --version` prints `0.1.2` for this release without opening a vault.

## Installer options and environment

| Name | Purpose |
|---|---|
| `--version <ver>`, `--version=<ver>` | Release version to install, without the leading `v`. |
| `--help`, `-h` | Print installer usage and exit 0. |
| `VAULT_VERSION` | Same as `--version`. A CLI `--version` overrides it. |
| `VAULT_INSTALL_DIR` | Directory for the `vault` binary. Default `~/.local/bin`. |
| `VAULT_SHARE_DIR` | Directory whose `migrations` subdirectory is replaced. Default `${XDG_DATA_HOME:-$HOME/.local/share}/vault`. |
| `VAULT_DOWNLOAD_BASE` | Base URL for release assets. Default `https://github.com/Akshay2642005/vault/releases/download/v<version>`. |
| `VAULT_LOCAL_TARBALL` | Path to a local archive. Skips download and checksum verification, and still requires `vault` and `migrations/` in the archive. |
| `VAULT_REPO` | GitHub `owner/repo` used for the latest-release lookup and default download URL. |

:::caution
`VAULT_LOCAL_TARBALL` bypasses checksum verification. Only use archives you built or obtained from a trusted source.
:::

## Build from source

Clone the repository and run the Blood workspace commands from the root:

```sh
blood check
blood test
blood build vault.main -o ./vault
./vault --help
./vault --version
```

To build and exercise the binary from source without writing a separate file:

```sh
blood run vault.main -- --version
```

Source builds require Blood 0.0.22 and Clang 16+. If package dependencies changed, regenerate the lock file:

```sh
blood pkg lock
```

### macOS Intel

The installer rejects `darwin-x86_64` because no prebuilt Blood toolchain is available for Intel Macs. On macOS Intel, install Blood 0.0.22 and Clang 16+ yourself and build from source as shown above.

### Migrations after building from source

Vault reads SQL migrations from the first location that works:

1. `VAULT_MIGRATIONS_DIR`, if set
2. `./migrations/0001_schema.sql` relative to the current directory
3. `$HOME/.local/share/vault/migrations/0001_schema.sql`
4. `./migrations` as a fallback

From a repository checkout the local `migrations/` directory is found automatically. If you copy the built binary elsewhere, either run it from a directory containing `migrations/`, install migrations under `~/.local/share/vault/migrations/`, or set `VAULT_MIGRATIONS_DIR`:

```sh
VAULT_MIGRATIONS_DIR=/path/to/vault/migrations ./vault list
```

## After installing over an existing vault

Vault reads an existing vault file automatically from the configured path. On macOS, the signed Keychain helper is installed beside `vault`. Run `vault register` to enroll Touch ID and `vault unlock --ttl 1h` for a TTL session. On other platforms run commands in a terminal and enter the master password when prompted.

If you use a custom configuration file, pass `--config <file>` to each command.

## Next steps

- [Quick start](/docs/start/quickstart) for the core command sequence
- [Configuration](/docs/reference/configuration) for custom vault and backup paths
- [Upgrading from Go Vault](/docs/upgrading) if you already have a database
