# Security policy

Vault is pre alpha and unaudited. Do not use it as a production security boundary.

## Reporting a vulnerability

Use GitHub private vulnerability reporting on this repository. Do not open a public issue for a vulnerability. Include the affected version, steps to reproduce, impact, and any suggested fix. You should receive an acknowledgement within 3 days and a status update within 7 days.

Please do not include real secrets, real vault files, or master passwords in a report. Use synthetic values and a temporary vault.

## Supported versions

Only the latest release receives security fixes. Version 0.1.x is a pre release line.

## Scope

In scope: key derivation, envelope encryption, secret masking, file permissions, backup and restore, import and export handling, installer checksum handling, and release workflows.

Out of scope: root or kernel compromise, memory forensics, compromised developer machine or toolchain, social engineering, and issues in third party packages that have no Vault specific impact.
