#!/bin/sh
# G0 U-07 and U-12 signing manual probe. Runs only in a throwaway directory.
# Never touches the login keychain or a real vault.
set -u

BIN=${VAULT_PROBE_SECURITY_BIN:-/usr/bin/security}
SENTINEL=${VAULT_PROBE_SENTINEL:-g0-sentinel-not-a-secret}
ROOT=""
LOG=""
MODE=${1:-probe}
ARG1=${2:-}
ARG2=${3:-}

cleanup() {
    if [ -n "$ROOT" ] && [ -d "$ROOT" ]; then
        case "$ROOT" in
            */vault-g0-keychain.*) rm -rf "$ROOT" ;;
        esac
    fi
}
on_signal() {
    cleanup
    exit 143
}
trap cleanup EXIT
trap on_signal INT TERM HUP

fail() {
    echo "keychain-probe: $1" >&2
    exit 1
}

validate_path() {
    root=$1
    kc=$2
    case "$kc" in
        *[Ll]ogin.keychain*) fail "refusing login keychain path" ;;
    esac
    case "$kc" in
        "$root"/*) ;;
        *) fail "refusing keychain path outside the temporary directory" ;;
    esac
}

make_root() {
    ROOT=$(mktemp -d "${TMPDIR:-/tmp}/vault-g0-keychain.XXXXXX") || fail "mktemp failed"
    mkdir -p "$ROOT/home/Library/Keychains"
}

validate_only() {
    validate_path "$ARG1" "$ARG2" || exit $?
    echo "path allowed: inside temporary directory"
}

require_safe_invocation() {
    for arg in "$@"; do
        if [ "$arg" = "$SENTINEL" ]; then
            echo "keychain-probe: refusing sentinel in argv" >&2
            exit 9
        fi
    done
}

run_probe() {
    make_root
    export HOME="$ROOT/home"
    kc="$ROOT/probe.keychain-db"
    validate_path "$ROOT" "$kc"
    echo "macOS version: $(sw_vers -productVersion 2>/dev/null || echo unknown)"
    echo "target arch: $(uname -m)"
    echo "throwaway keychain under $ROOT"

    "$BIN" create-keychain -p probe-pass "$kc" >/dev/null 2>&1 || fail "create-keychain failed"
    "$BIN" unlock-keychain -p probe-pass "$kc" >/dev/null 2>&1 || fail "unlock-keychain failed"
    echo "throwaway keychain created and unlocked"

    # No-argv attempt: -w as the final option asks for the password on a terminal.
    no_argv_status=0
    printf '%s\n' "$SENTINEL" | "$BIN" add-generic-password -a probe-user -s vault-g0-noargv -U "$kc" -w >/dev/null 2>&1 || no_argv_status=$?
    echo "no-argv add attempt exit=$no_argv_status"

    # ACL attempt uses the documented -w form on a throwaway sentinel only.
    helper="$ROOT/helper"
    src="$ROOT/helper.c"
    cat >"$src" <<'CSRC'
#include <Security/Security.h>
#include <stdio.h>
#include <string.h>
int main(int argc, char **argv) {
    if (argc != 4) return 2;
    SecKeychainRef kc = NULL;
    OSStatus open_st = SecKeychainOpen(argv[3], &kc);
    if (open_st != 0) { printf("open status=%d\n", (int)open_st); return 4; }
    UInt32 len = 0;
    void *data = 0;
    SecKeychainItemRef item = 0;
    OSStatus st = SecKeychainFindGenericPassword(
        kc, (UInt32)strlen(argv[1]), argv[1], (UInt32)strlen(argv[2]), argv[2],
        &len, &data, &item);
    if (kc) CFRelease(kc);
    if (st != 0) { printf("read status=%d\n", (int)st); return 3; }
    printf("read ok len=%u\n", (unsigned)len);
    if (data) SecKeychainItemFreeContent(NULL, data);
    if (item) CFRelease(item);
    return 0;
}
CSRC
    cc -O0 -o "$helper" "$src" -framework Security -framework CoreFoundation >/dev/null 2>&1 || { echo "helper compile failed"; rm -f "$helper"; }
    if [ -x "$helper" ]; then
        /usr/bin/codesign --force --sign - "$helper" >/dev/null 2>&1 || true
        /usr/bin/codesign --verify --strict "$helper" >/dev/null 2>&1
        echo "helper codesign verify exit=$?"
        echo "helper signing details:"
        /usr/bin/codesign -dv --verbose=2 "$helper" 2>&1 | grep -E "Identifier=|TeamIdentifier=|Signature=" || true
        "$BIN" add-generic-password -a probe-user -s vault-g0-acl -w "$SENTINEL" -T "$helper" "$kc" >/dev/null 2>&1
        echo "ACL add with trusted helper exit=$?"
        "$helper" vault-g0-acl probe-user "$kc" >"$ROOT/trusted-same.out" 2>&1
        echo "trusted helper same path exit=$? output=$(cat "$ROOT/trusted-same.out")"
        cp "$helper" "$ROOT/helper-copy"
        "$ROOT/helper-copy" vault-g0-acl probe-user "$kc" >"$ROOT/trusted-copy.out" 2>&1
        echo "trusted helper copied path exit=$? output=$(cat "$ROOT/trusted-copy.out")"
        cc -O0 -o "$helper" "$src" -framework Security -framework CoreFoundation >/dev/null 2>&1
        "$helper" vault-g0-acl probe-user "$kc" >"$ROOT/untrusted-same.out" 2>&1
        echo "untrusted unsigned helper same path exit=$? output=$(cat "$ROOT/untrusted-same.out")"
    fi

    "$BIN" delete-keychain "$kc" >/dev/null 2>&1 || true
    echo "throwaway keychain deleted"
}

write_fake_security() {
    fake=$1
    cat >"$fake" <<'FAKE'
#!/bin/sh
log=${FAKE_SECURITY_LOG:-/dev/null}
printf '%s\n' "$*" >> "$log"
for arg in "$@"; do
    if [ -n "${FAKE_SECURITY_SENTINEL:-}" ] && [ "$arg" = "$FAKE_SECURITY_SENTINEL" ]; then
        echo "sentinel passed in argv" >&2
        exit 9
    fi
done
if [ "${FAKE_SECURITY_MODE:-ok}" = "fail" ]; then
    exit 1
fi
if [ "${FAKE_SECURITY_MODE:-ok}" = "sleep" ]; then
    sleep 5
fi
exit 0
FAKE
    chmod +x "$fake"
}

safety_tests() {
    base=$(mktemp -d "${TMPDIR:-/tmp}/vault-g0-key-safety.XXXXXX") || fail "mktemp failed"
    case "$base" in
        */vault-g0-key-safety.*) ;;
        *) fail "unexpected temp path" ;;
    esac
    cleanup_base() { rm -rf "$base"; }
    trap 'cleanup; cleanup_base' EXIT INT TERM HUP
    mkdir -p "$base/tmp" "$base/home/Library/Keychains"
    fake="$base/fake-security"
    log="$base/security.log"
    write_fake_security "$fake"
    login="$base/home/Library/Keychains/login.keychain-db"
    outside="$base/outside.keychain-db"
    printf 'canary-login\n' >"$login"
    printf 'canary-outside\n' >"$outside"

    # Refuse login keychain path.
    if VAULT_PROBE_SECURITY_BIN="$fake" FAKE_SECURITY_LOG="$log" HOME="$base/home" \
        TMPDIR="$base/tmp" sh "$0" validate-only "$base/tmp/root" "$login" >/dev/null 2>&1; then
        fail "login path was accepted"
    fi
    if VAULT_PROBE_SECURITY_BIN="$fake" FAKE_SECURITY_LOG="$log" HOME="$base/home" \
        TMPDIR="$base/tmp" sh "$0" validate-only "$login" "$login" >/dev/null 2>&1; then
        fail "login keychain path was accepted"
    fi
    # Run with a fake HOME and ensure the fake binary was never invoked for refused paths.
    if [ -s "$log" ]; then fail "fake security invoked for refused path"; fi
    [ "$(cat "$login")" = "canary-login" ] || fail "login canary changed"

    # Refuse path outside temporary directory.
    if VAULT_PROBE_SECURITY_BIN="$fake" FAKE_SECURITY_LOG="$log" HOME="$base/home" \
        TMPDIR="$base/tmp" sh "$0" validate-only "$base/other-root" "$outside" >/dev/null 2>&1; then
        fail "outside path was accepted"
    fi
    [ "$(cat "$outside")" = "canary-outside" ] || fail "outside canary changed"
    [ ! -s "$log" ] || fail "fake security invoked for outside path"

    # Valid probe uses fake security, fake HOME and a temp root. Fail mode must clean up.
    out_err="$base/err.out"
    if VAULT_PROBE_SECURITY_BIN="$fake" FAKE_SECURITY_LOG="$log" HOME="$base/home" \
        TMPDIR="$base/tmp" FAKE_SECURITY_MODE=fail FAKE_SECURITY_SENTINEL="$SENTINEL" \
        sh "$0" probe >"$out_err" 2>&1; then
        # Probe may still exit 0 after recording failure, but it must not leak secret or argv sentinel.
        true
    fi
    if grep -q "$SENTINEL" "$out_err"; then fail "sentinel leaked to output"; fi
    if [ -n "$(find "$base/tmp" -maxdepth 1 -name 'vault-g0-keychain.*' -print)" ]; then
        fail "temp directory left after failed probe"
    fi
    [ "$(cat "$login")" = "canary-login" ] || fail "login canary changed after probe"
    [ "$(cat "$outside")" = "canary-outside" ] || fail "outside canary changed after probe"

    # Interruption cleanup: send TERM to the script after it creates its temp directory.
    if VAULT_PROBE_SECURITY_BIN="$fake" FAKE_SECURITY_LOG="$log" HOME="$base/home" \
        TMPDIR="$base/tmp" sh "$0" interrupt-probe >/dev/null 2>&1; then
        fail "interrupt probe exited zero"
    fi
    if [ -n "$(find "$base/tmp" -maxdepth 1 -name 'vault-g0-keychain.*' -print)" ]; then
        fail "temp directory left after interruption"
    fi
    if grep -q "$SENTINEL" "$log" 2>/dev/null; then fail "sentinel passed in argv to fake security"; fi
    echo "safety-tests ok"
}

if [ "$MODE" = "validate-only" ]; then
    validate_only
    exit 0
fi
if [ "$MODE" = "safety-tests" ]; then
    safety_tests
    exit 0
fi
if [ "$MODE" = "probe" ]; then
    run_probe
    exit 0
fi
if [ "$MODE" = "interrupt-probe" ]; then
    make_root
    touch "$ROOT/active"
    kill -TERM $$
    echo "still alive after TERM"
    exit 0
fi
fail "usage: keychain.sh probe | safety-tests | validate-only <root-or-path> <keychain-path>"
