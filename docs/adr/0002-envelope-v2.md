# ADR-0002 Envelope v2 with DEK and canonical AAD

Date: 2027-01-01
Status: Accepted
Related: SEC-05, PRF-03, PRF-04

## Context

Version 1 encrypts each secret value directly with the Argon2id-derived master key and no associated data. That makes key rotation expensive and allows ciphertext from one row to be moved to another row without detection. Version 1 vaults and fixtures must stay readable.

## Decision

Version 2 uses a random 256-bit data encryption key (DEK) per vault. The DEK is wrapped with the password-derived key encryption key (KEK) using AES-256-GCM and purpose AAD. Each secret value is encrypted with AES-256-GCM under the DEK using a random 12-byte nonce.

The v2 envelope stores a version tag, key id, algorithm id, base64 nonce, ciphertext, and tag. Associated data is canonical and length-prefixed: vault id, purpose, project id, environment, key or secret id, secret version, envelope version, and schema version. Changing any AAD field fails authentication.

Readers dual-read version 1 and version 2. Upgrade is explicit through `vault upgrade`, never on open. Migration re-encrypts every secret and version in a transaction after a verified backup and verifies sample decrypts before commit.

## Consequences

Row swaps across environment, key, or version fail closed. Password changes can later re-wrap the DEK without rewriting values. Existing v1 fixtures and exports remain readable. The migration and tamper test matrix must ship with the change.
