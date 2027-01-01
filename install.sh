#!/usr/bin/env bash
set -euo pipefail

REPO="${VAULT_REPO:-Akshay2642005/vault}"
VERSION="${VAULT_VERSION:-}"
INSECURE="${VAULT_INSECURE:-0}"
while [ "$#" -gt 0 ]; do
  case "$1" in
    --version) VERSION="${2:-}"; shift 2 ;;
    --version=*) VERSION="${1#--version=}"; shift ;;
    --insecure) INSECURE=1; shift ;;
    -h|--help)
      echo "Usage: install.sh [--version VERSION] [--insecure]"
      echo "Environment: VAULT_VERSION, VAULT_INSECURE, VAULT_INSTALL_DIR, VAULT_SHARE_DIR, VAULT_LOCAL_TARBALL, VAULT_DOWNLOAD_BASE"
      exit 0 ;;
    *) echo "install.sh: unknown argument: $1" >&2; exit 2 ;;
  esac
done

os="$(uname -s | tr '[:upper:]' '[:lower:]')"
arch="$(uname -m)"
case "$os" in
  darwin|linux) ;;
  *) echo "install.sh: unsupported operating system: $os" >&2; exit 1 ;;
esac
case "$arch" in
  x86_64|amd64) arch="x86_64" ;;
  arm64|aarch64) arch="arm64" ;;
  *) echo "install.sh: unsupported architecture: $arch" >&2; exit 1 ;;
esac
target="${os}-${arch}"
case "$target" in
  linux-x86_64|darwin-arm64) ;;
  darwin-x86_64)
    echo "install.sh: prebuilt Blood toolchain is not available for macOS x86_64; install on Apple Silicon or build from source" >&2
    exit 1
    ;;
  *) echo "install.sh: unsupported target: $target" >&2; exit 1 ;;
esac

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

if [ -n "${VAULT_LOCAL_TARBALL:-}" ]; then
  archive="$VAULT_LOCAL_TARBALL"
else
  if [ -z "$VERSION" ]; then
    VERSION="$(curl -fsSL "https://api.github.com/repos/${REPO}/releases/latest" | sed -n 's/.*"tag_name": *"v\([^"]*\)".*/\1/p' | head -n 1)"
  fi
  if [ -z "$VERSION" ]; then
    echo "install.sh: could not determine the latest release version" >&2
    exit 1
  fi
  base="${VAULT_DOWNLOAD_BASE:-https://github.com/${REPO}/releases/download/v${VERSION}}"
  archive="$tmp/blood-vault-${target}.tar.gz"
  curl -fsSL "${base}/blood-vault-${target}.tar.gz" -o "$archive"
  if [ "$INSECURE" = "1" ]; then
    echo "install.sh: WARNING: --insecure skips checksum verification" >&2
  else
    if ! curl -fsSL "${base}/SHA256SUMS" -o "$tmp/SHA256SUMS"; then
      echo "install.sh: SHA256SUMS is required for remote installs; pass --insecure only if you accept the risk" >&2
      exit 1
    fi
    expected="$(awk -v f="blood-vault-${target}.tar.gz" '$2 == f || $2 == "*"f { print $1 }' "$tmp/SHA256SUMS" | head -n 1)"
    if [ -z "$expected" ]; then
      echo "install.sh: SHA256SUMS has no entry for blood-vault-${target}.tar.gz; pass --insecure only if you accept the risk" >&2
      exit 1
    fi
    actual="$(shasum -a 256 "$archive" 2>/dev/null | awk '{print $1}' || sha256sum "$archive" | awk '{print $1}')"
    if [ "$expected" != "$actual" ]; then
      echo "install.sh: checksum mismatch for blood-vault-${target}.tar.gz" >&2
      exit 1
    fi
  fi
fi

mkdir -p "$tmp/unpacked"
tar -xzf "$archive" -C "$tmp/unpacked"
[ -f "$tmp/unpacked/vault" ] || { echo "install.sh: archive is missing vault" >&2; exit 1; }
[ -d "$tmp/unpacked/migrations" ] || { echo "install.sh: archive is missing migrations" >&2; exit 1; }

install_dir="${VAULT_INSTALL_DIR:-$HOME/.local/bin}"
share_dir="${VAULT_SHARE_DIR:-${XDG_DATA_HOME:-$HOME/.local/share}/vault}"
mkdir -p "$install_dir" "$share_dir"
install -m 0755 "$tmp/unpacked/vault" "$install_dir/vault"
if [ -f "$tmp/unpacked/vault-keychain-helper" ]; then
  install -m 0755 "$tmp/unpacked/vault-keychain-helper" "$install_dir/vault-keychain-helper"
  echo "Installed keychain helper to $install_dir/vault-keychain-helper"
fi
rm -rf "$share_dir/migrations"
cp -R "$tmp/unpacked/migrations" "$share_dir/migrations"

echo "Installed vault to $install_dir/vault"
echo "Installed migrations to $share_dir/migrations"
case ":$PATH:" in
  *":$install_dir:"*) ;;
  *) echo "Add $install_dir to PATH: export PATH=\"$install_dir:\$PATH\"" ;;
esac
