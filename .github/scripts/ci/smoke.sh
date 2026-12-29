#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
#  smoke.sh — proves the built Vault binary satisfies the clean-start and
#  no-color safety checks without touching a real user home (AC-W10, AC-C1,
#  AC-C19, AC-C21).
#
#  Usage: bash .github/scripts/ci/smoke.sh [path-to-vault]
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

BIN="${1:-./vault}"
EXPECTED_VERSION="${EXPECTED_VERSION:-0.1.1}"

if [ ! -x "$BIN" ]; then
  echo "::error::binary not found or not executable: $BIN" >&2
  exit 1
fi

tmp_home="$(mktemp -d)"
orig_home="${HOME:-}"
trap 'rm -rf "$tmp_home"' EXIT

export HOME="$tmp_home"
export NO_COLOR=1
export XDG_CONFIG_HOME="$tmp_home/.config"
export XDG_DATA_HOME="$tmp_home/.local/share"

failures=0
fail() {
  echo "::error::$1" >&2
  failures=$((failures + 1))
}

# 1. --version matches the pinned product version and opens no vault.
set +e
version_out="$("$BIN" --version 2>&1)"
version_rc=$?
set -e
if [ "$version_rc" -ne 0 ]; then
  fail "vault --version exited ${version_rc}"
fi
if [ "$version_out" != "$EXPECTED_VERSION" ]; then
  fail "vault --version printed '${version_out}', expected '${EXPECTED_VERSION}'"
fi

# 2. blood run vault.main -- --version prints the same value (AC-W10).
# Keep the real HOME for the toolchain store installed by setup-blood; --version
# is pre-scanned before any vault file is opened.
if command -v blood >/dev/null 2>&1 && [ -f workspace.blood ]; then
  set +e
  run_out="$(HOME="$orig_home" blood run vault.main -- --version 2>&1)"
  run_rc=$?
  set -e
  if [ "$run_rc" -ne 0 ]; then
    fail "blood run vault.main -- --version exited ${run_rc}"
  fi
  if [ "$run_out" != "$EXPECTED_VERSION" ]; then
    fail "blood run --version printed '${run_out}', expected '${EXPECTED_VERSION}'"
  fi
fi

# 3. Control output exits 0 and emits no ESC bytes when NO_COLOR=1.
check_no_escape() {
  local name="$1"
  local output="$2"
  local rc="$3"
  if [ "$rc" -ne 0 ]; then
    fail "${name} exited ${rc}"
  fi
  if printf '%s' "$output" | LC_ALL=C grep -q "$(printf '\033')"; then
    fail "${name} emitted an ESC byte while NO_COLOR=1"
  fi
}

set +e
help_out="$("$BIN" --help 2>&1)"
help_rc=$?
comp_out="$("$BIN" completion bash 2>&1)"
comp_rc=$?
set -e

check_no_escape "vault --help" "$help_out" "$help_rc"
check_no_escape "vault completion bash" "$comp_out" "$comp_rc"

# 4. None of the control paths may create a vault or config file.
if [ -e "$tmp_home/.local/share/vault/vault.db" ] || [ -e "$tmp_home/.config/vault/config.yaml" ]; then
  fail "--version, --help, and completion must not create a vault or config file"
fi

if [ "$failures" -ne 0 ]; then
  echo "smoke test failed: ${failures} check(s)" >&2
  exit 1
fi

echo "smoke test passed (${BIN} --version = ${EXPECTED_VERSION})"
