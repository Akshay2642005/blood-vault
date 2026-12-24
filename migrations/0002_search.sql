-- Metadata only full text search over secret keys, tags and locations.
-- Plaintext secret values are never indexed.

CREATE VIRTUAL TABLE IF NOT EXISTS secrets_fts USING fts5(
    project_id,
    environment,
    key,
    tags,
    content=secrets,
    content_rowid=rowid
);

CREATE TRIGGER IF NOT EXISTS secrets_ai AFTER INSERT ON secrets BEGIN
    INSERT INTO secrets_fts(rowid, project_id, environment, key, tags)
    VALUES (new.rowid, new.project_id, new.environment, new.key, new.tags);
END;

CREATE TRIGGER IF NOT EXISTS secrets_ad AFTER DELETE ON secrets BEGIN
    INSERT INTO secrets_fts(secrets_fts, rowid, project_id, environment, key, tags)
    VALUES ('delete', old.rowid, old.project_id, old.environment, old.key, old.tags);
END;

CREATE TRIGGER IF NOT EXISTS secrets_au AFTER UPDATE ON secrets BEGIN
    INSERT INTO secrets_fts(secrets_fts, rowid, project_id, environment, key, tags)
    VALUES ('delete', old.rowid, old.project_id, old.environment, old.key, old.tags);
    INSERT INTO secrets_fts(rowid, project_id, environment, key, tags)
    VALUES (new.rowid, new.project_id, new.environment, new.key, new.tags);
END;
