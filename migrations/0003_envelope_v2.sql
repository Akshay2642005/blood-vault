-- Version 2 envelope and KDF descriptor columns on vault metadata.
-- Additive columns keep schema version 1 readable.
ALTER TABLE vault_metadata ADD COLUMN kdf_descriptor TEXT;
ALTER TABLE vault_metadata ADD COLUMN wrapped_dek TEXT;
ALTER TABLE vault_metadata ADD COLUMN key_id TEXT;
ALTER TABLE vault_metadata ADD COLUMN vault_id TEXT;
ALTER TABLE vault_metadata ADD COLUMN envelope_version INTEGER NOT NULL DEFAULT 1;
