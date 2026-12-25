#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
BIN="${VAULT_BIN:-$ROOT/vault}"

blood check
blood test
blood build vault.main -o "$BIN"

TMP="$(mktemp -d "${TMPDIR:-/tmp}/vault-smoke.XXXXXX")"
trap 'rm -rf "$TMP"' EXIT
cat > "$TMP/config.yaml" <<CFG
storage:
  primary:
    type: sqlite
    path: $TMP/vault.db
  backup:
    type: sqlite
    path: $TMP/backup.db
CFG

python3 - "$BIN" "$TMP" <<'PY'
import os
import pty
import select
import subprocess
import sys
import time

bin_path, tmp = sys.argv[1], sys.argv[2]
cfg = os.path.join(tmp, "config.yaml")
password = "VaultSmokePass1!"


def run(args, expect=None, code=0, reject=None):
    argv = [bin_path, "--config", cfg] + args
    master, slave = pty.openpty()
    env = dict(os.environ)
    env["TERM"] = "dumb"
    env["VAULT_NO_KEYCHAIN"] = "1"
    proc = subprocess.Popen(argv, stdin=slave, stdout=slave, stderr=slave, close_fds=True, env=env)
    os.close(slave)
    output = bytearray()
    prompts = 0
    deadline = time.time() + 30
    while time.time() < deadline:
        try:
            ready, _, _ = select.select([master], [], [], 0.1)
            if ready:
                chunk = os.read(master, 4096)
                if not chunk:
                    break
                output.extend(chunk)
                count = output.lower().count(b"password")
                while prompts < count:
                    os.write(master, (password + "\n").encode())
                    prompts += 1
        except OSError:
            break
        if proc.poll() is not None:
            while True:
                try:
                    ready, _, _ = select.select([master], [], [], 0.05)
                    if not ready:
                        break
                    chunk = os.read(master, 4096)
                    if not chunk:
                        break
                    output.extend(chunk)
                except OSError:
                    break
            break
    os.close(master)
    try:
        rc = proc.wait(timeout=5)
    except subprocess.TimeoutExpired:
        proc.kill()
        rc = 124
    text = output.decode("utf-8", "replace")
    if rc != code or (expect is not None and expect not in text) or (reject is not None and reject in text):
        print("FAILED:", " ".join(args), "rc", rc)
        print(text)
        sys.exit(1)
    return text


run(["init"], "Vault initialized")
run(["project", "create", "smokeapp"])
run(["set", "smokeapp/dev/API_KEY", "smoke-secret-123", "--type", "api_key", "--tags", "backend,api"])
run(["get", "smokeapp/dev/API_KEY"], "**********", reject="smoke-secret-123")
run(["get", "smokeapp/dev/API_KEY", "--show"], "smoke-secret-123")
run(["list", "smokeapp/development"], "API_KEY")
run(["version", "smokeapp/dev/API_KEY"], "v1")
run(["search", "API_KEY"], "API_KEY")
run(["show", "smokeapp"], "Projects")
run(["run", "smokeapp/dev", "--dry-run", "--", "sh", "-c", "echo hi"], "API_KEY", reject="smoke-secret-123")
run(["run", "smokeapp/dev", "--", "sh", "-c", "echo \"$API_KEY\""], "smoke-secret-123")
run(["export", "smokeapp/dev", "-o", os.path.join(tmp, "out.env"), "--mask"], "Exported 1 secrets", reject="smoke-secret-123")
run(["backup", "-o", os.path.join(tmp, "backup.db")], "Backup")
run(["restore", os.path.join(tmp, "backup.db"), "--force"], "Restore")
run(["completion", "bash"], "complete -F")
print("smoke ok")
PY
