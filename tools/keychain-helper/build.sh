#!/usr/bin/env bash
set -euo pipefail
out="${1:-vault-keychain-helper}"
root="$(cd "$(dirname "$0")/../.." && pwd)"
clang -O2 -fobjc-arc -Wno-deprecated-declarations \
  -o "$out" "$root/tools/keychain-helper/vault-keychain-helper.m" \
  -framework Security -framework CoreFoundation -framework LocalAuthentication -framework Foundation
/usr/bin/codesign --force --sign - "$out" >/dev/null
/usr/bin/codesign --verify --strict "$out"
echo "built and signed $out"
