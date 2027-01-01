#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/../.." && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
helper="$tmp/vault-keychain-helper"
bash "$root/tools/keychain-helper/build.sh" "$helper" >/dev/null
keychain="$tmp/test.keychain-db"
/usr/bin/security create-keychain -p probe-pass "$keychain" >/dev/null 2>&1
/usr/bin/security unlock-keychain -p probe-pass "$keychain" >/dev/null 2>&1
printf 'helper-test-value' | VAULT_KEYCHAIN_PATH="$keychain" "$helper" put vault.session /tmp/vault-test.db
value="$(VAULT_KEYCHAIN_PATH="$keychain" "$helper" get vault.session /tmp/vault-test.db)"
[ "$value" = "helper-test-value" ]
VAULT_KEYCHAIN_PATH="$keychain" "$helper" delete vault.session /tmp/vault-test.db
if VAULT_KEYCHAIN_PATH="$keychain" "$helper" exists vault.session /tmp/vault-test.db; then
  echo "helper test failed: item still exists" >&2
  exit 1
fi
/usr/bin/security delete-keychain "$keychain" 2>/dev/null || true
echo "keychain helper tests ok"
