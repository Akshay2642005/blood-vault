-- Vault schema version 1: metadata, projects, environments, secrets, versions.
-- Legacy sync tables and columns are kept so existing Vault databases remain
-- openable. New local only Vault code never reads or writes them.

CREATE TABLE IF NOT EXISTS vault_metadata (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    version INTEGER NOT NULL,
    salt TEXT NOT NULL,
    auth_hash TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS projects (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    description TEXT,
    config TEXT,
    created_at TIMESTAMP NOT NULL,
    created_by TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL
);

CREATE TABLE IF NOT EXISTS environments (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    protected BOOLEAN DEFAULT FALSE,
    requires_mfa BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    UNIQUE(project_id, name)
);

CREATE TABLE IF NOT EXISTS secrets (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    environment TEXT NOT NULL,
    key TEXT NOT NULL,
    value BLOB NOT NULL,
    type TEXT NOT NULL,
    tags TEXT,
    metadata TEXT,
    version INTEGER NOT NULL DEFAULT 1,
    previous_id TEXT,
    created_at TIMESTAMP NOT NULL,
    created_by TEXT NOT NULL,
    updated_at TIMESTAMP NOT NULL,
    updated_by TEXT NOT NULL,
    expires_at TIMESTAMP,
    rotate_at TIMESTAMP,
    owner TEXT NOT NULL,
    checksum TEXT NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'not_enabled',
    last_synced_at TIMESTAMP,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    FOREIGN KEY (previous_id) REFERENCES secrets(id),
    UNIQUE(project_id, environment, key)
);

CREATE TABLE IF NOT EXISTS secret_versions (
    id TEXT PRIMARY KEY,
    secret_id TEXT NOT NULL,
    value BLOB NOT NULL,
    version INTEGER NOT NULL,
    created_at TIMESTAMP NOT NULL,
    created_by TEXT NOT NULL,
    checksum TEXT NOT NULL,
    FOREIGN KEY (secret_id) REFERENCES secrets(id) ON DELETE CASCADE,
    UNIQUE(secret_id, version)
);

-- Legacy sync tables. Kept for schema compatibility and never touched by
-- local only Vault code.
CREATE TABLE IF NOT EXISTS secret_tombstones (
    id TEXT PRIMARY KEY,
    project_id TEXT NOT NULL,
    environment TEXT NOT NULL,
    key TEXT NOT NULL,
    checksum TEXT,
    deleted_at TIMESTAMP NOT NULL,
    deleted_by TEXT,
    FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
    UNIQUE(project_id, environment, key)
);

CREATE TABLE IF NOT EXISTS sync_runs (
    id TEXT PRIMARY KEY,
    started_at TIMESTAMP NOT NULL,
    finished_at TIMESTAMP NOT NULL,
    direction TEXT NOT NULL,
    strategy TEXT NOT NULL,
    scope TEXT,
    status TEXT NOT NULL,
    dry_run BOOLEAN NOT NULL DEFAULT 0,
    pushed INTEGER NOT NULL DEFAULT 0,
    pulled INTEGER NOT NULL DEFAULT 0,
    conflicts INTEGER NOT NULL DEFAULT 0,
    error TEXT
);

CREATE INDEX IF NOT EXISTS idx_secrets_project ON secrets(project_id);
CREATE INDEX IF NOT EXISTS idx_secrets_env ON secrets(environment);
CREATE INDEX IF NOT EXISTS idx_secrets_key ON secrets(key);
CREATE INDEX IF NOT EXISTS idx_secrets_updated ON secrets(updated_at);
CREATE INDEX IF NOT EXISTS idx_secrets_expires ON secrets(expires_at);
CREATE INDEX IF NOT EXISTS idx_secrets_rotate ON secrets(rotate_at);
CREATE INDEX IF NOT EXISTS idx_secret_versions_secret ON secret_versions(secret_id);
CREATE INDEX IF NOT EXISTS idx_sync_runs_started ON sync_runs(started_at DESC);
