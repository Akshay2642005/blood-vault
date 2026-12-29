#!/usr/bin/env bash
set -euo pipefail
repo_root="$(cd "$(dirname "$0")/../../.." && pwd)"
tmp="$(mktemp -d)"
port=$((20000 + RANDOM % 20000))
server_pid=""
cleanup() { if [ -n "$server_pid" ]; then kill "$server_pid" 2>/dev/null || true; fi; rm -rf "$tmp"; }
trap cleanup EXIT
os="$(uname -s | tr '[:upper:]' '[:lower:]')"
case "$(uname -m)" in x86_64|amd64) arch=x86_64 ;; arm64|aarch64) arch=arm64 ;; *) echo "unsupported test host" >&2; exit 1 ;; esac
target="${os}-${arch}"
archive="blood-vault-${target}.tar.gz"
mkdir -p "$tmp/release" "$tmp/stage/migrations"
printf '#!/bin/sh\necho 0.1.1\n' > "$tmp/stage/vault"
chmod +x "$tmp/stage/vault"
printf 'select 1;\n' > "$tmp/stage/migrations/0001_schema.sql"
tar -C "$tmp/stage" -czf "$tmp/release/$archive" vault migrations
python3 -m http.server "$port" --bind 127.0.0.1 --directory "$tmp/release" >/dev/null 2>&1 &
server_pid=$!
sleep 0.5
base="http://127.0.0.1:$port"
home="$tmp/home"
mkdir -p "$home"
run_install() {
  HOME="$home" VAULT_VERSION=0.1.1 VAULT_DOWNLOAD_BASE="$base" \
  VAULT_INSTALL_DIR="$tmp/install" VAULT_SHARE_DIR="$tmp/share" "$@" 2>&1
}
if run_install bash "$repo_root/install.sh" >/dev/null 2>&1; then
  echo "install without SHA256SUMS should fail" >&2; exit 1
fi
printf '%064d  %s\n' 0 "$archive" > "$tmp/release/SHA256SUMS"
if run_install bash "$repo_root/install.sh" >/dev/null 2>&1; then
  echo "install with bad SHA256SUMS should fail" >&2; exit 1
fi
run_install bash "$repo_root/install.sh" --insecure >/dev/null 2>&1
test -x "$tmp/install/vault"
rm -rf "$tmp/install" "$tmp/share"
if command -v sha256sum >/dev/null 2>&1; then sum="$(sha256sum "$tmp/release/$archive" | awk '{print $1}')"; else sum="$(shasum -a 256 "$tmp/release/$archive" | awk '{print $1}')"; fi
printf '%s  %s\n' "$sum" "$archive" > "$tmp/release/SHA256SUMS"
run_install bash "$repo_root/install.sh" >/dev/null 2>&1
test -x "$tmp/install/vault"
echo "install tests ok"
