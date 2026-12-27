export type KanbanCard = {
  title: string;
  description: string;
  meta: string;
  priority?: string;
};

export type KanbanColumn = {
  id: string;
  title: string;
  note: string;
  cards: KanbanCard[];
};

export const kanbanColumns: KanbanColumn[] = [
  {
    id: "in-progress",
    title: "In progress",
    note: "0.1.1 trust sprint · weeks 1–2",
    cards: [
      {
        title: "Keychain & session hardening",
        description:
          "Remove the Keychain -A ACL, stop passing key material in argv, and make the Touch ID boundary honest.",
        meta: "SEC-01–03 · 0.1.1",
        priority: "P0",
      },
      {
        title: "Owner-only file permissions",
        description:
          "Force 0600 files and 0700 directories for the vault, backups, exports, config, and helpers under any umask.",
        meta: "SEC-10 · 0.1.1",
        priority: "P0",
      },
      {
        title: "Documentation truth pass",
        description:
          "Make README, site, help, and release claims match tested behavior; remove unsafe argv examples and unverified claims.",
        meta: "DX-07 · 0.1.1",
        priority: "P0",
      },
      {
        title: "Installer & release hardening",
        description:
          "Fail closed on checksum errors, pin CI dependencies, and add disclosure and community baselines before launch.",
        meta: "SUP-01/02/05 · 0.1.1",
        priority: "P0",
      },
    ],
  },
  {
    id: "backlog",
    title: "Backlog",
    note: "0.1.2 → 0.4+ · gated by release gates",
    cards: [
      {
        title: "Envelope v2 & verified reads",
        description:
          "DEK/KEK envelope, canonical AAD, versioned KDF descriptors, tamper-checked reads, and explicit migration of v1 fixtures.",
        meta: "SEC-05/08 · 0.1.2",
        priority: "P0",
      },
      {
        title: "Snapshot-safe backup & restore",
        description:
          "Integrity-checked local snapshots, atomic rollback-safe restore, sidecar handling, and transactional store mutations.",
        meta: "DAT-01/05 · 0.1.2",
        priority: "P0",
      },
      {
        title: "A real process wrapper",
        description:
          "Make vault run stream I/O, forward signals, scope injected keys with --only, mask child output, and accept stdin secrets.",
        meta: "MEM-01–06 · 0.1.3",
        priority: "P0",
      },
      {
        title: "Platform parity & packaging",
        description:
          "Add Linux arm64 and its session cache, package-manager installs, and signed, attested releases with an SBOM.",
        meta: "0.2.0",
        priority: "P1",
      },
      {
        title: "Scoped agent broker",
        description:
          "A stdio-only broker with explicit grants, approvals, TTLs, and audit — only after the independent security review closes.",
        meta: "0.3.0 · G3",
        priority: "P1",
      },
      {
        title: "Longer bets",
        description:
          "Hardware-backed keys, optional metadata confidentiality, deeper ecosystem interoperability, and other evidence-gated work.",
        meta: "0.4+",
        priority: "P3",
      },
    ],
  },
  {
    id: "completed",
    title: "Completed",
    note: "v0.1.0 baseline shipped 2026-12-26",
    cards: [
      {
        title: "v0.1.0 local vault",
        description:
          "Nine Blood packages, one SQLite file, projects, environments, secret versions, and FTS5 metadata search.",
        meta: "v0.1.0",
      },
      {
        title: "Encryption baseline",
        description:
          "Argon2id key derivation and AES-256-GCM envelopes with schema version 1 and Go-era fixture compatibility.",
        meta: "v0.1.0",
      },
      {
        title: "CLI + terminal UI",
        description:
          "21 commands with aliases, masked-by-default renderers, JSON output, search, diff, dashboard, and completions.",
        meta: "v0.1.0",
      },
      {
        title: "Unlock, lock & Keychain flow",
        description:
          "register, unlock, lock, macOS login Keychain session caching, and password fallback.",
        meta: "v0.1.0",
      },
      {
        title: "Releases & site",
        description:
          "Linux x86_64 and macOS arm64 archives with SHA256SUMS, a curl installer, docs, and the public website.",
        meta: "v0.1.0",
      },
    ],
  },
];
