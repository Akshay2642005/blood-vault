# ADR-0003 KDF descriptor and password policy

Date: 2027-01-01
Status: Accepted
Related: SEC-06, SEC-07, PRF-03

## Context

Version 1 stores only salt and auth hash and uses fixed Argon2id parameters. New vaults need a stored descriptor so parameters can be calibrated and changed without losing old vaults. The old composition rules reject long passphrases and are weaker than the current NIST and OWASP guidance.

## Decision

Store a KDF descriptor with id, Argon2 version, memory KiB, time cost, parallelism, salt length, tag length, and calibration time. Legacy vaults without a descriptor use the version 1 defaults: Argon2id, 64 MiB, t=3, p=4, 32-byte salt and key. Keep the 64 MiB/t=3/p=4 floor unless recorded benchmark data justifies a change.

New vaults require at least 15 characters, allow spaces and Unicode, remove composition rules, and reject a bundled offline common password sample list. Existing vaults stay grandfathered and unlock with their old password; policy changes apply when a password is created or changed.

## Consequences

Descriptor round trips and legacy unlock tests are required. Calibration changes re-wrap the vault key, not secret data. The bundled blocklist is offline and never sends anything over the network.
