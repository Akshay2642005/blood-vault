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
    note: "0.1.2 hardening · weeks 3–5",
    cards: [
      {
        title: "Envelope v2 and verified reads",
        description:
          "DEK/KEK envelope, canonical AAD, versioned KDF descriptors, tamper-checked reads, and explicit upgrade of v1 fixtures.",
        meta: "SEC-05/08 · 0.1.2",
        priority: "P0",
      },
      {
        title: "Snapshot safe backup and restore",
        description:
          "Integrity checked local snapshots, atomic rollback safe restore, sidecar handling, and transactional store mutations.",
        meta: "SEC-11 · DAT-01/05 · 0.1.2",
        priority: "P0",
      },
      {
        title: "Migration ledger and parse first startup",
        description:
          "Track applied migrations with checksums, validate before open, and keep help, version, lock, restore, and completion free of database side effects.",
        meta: "DAT-04 · PRF-03 · 0.1.2",
        priority: "P0",
      },
      {
        title: "Session seam and error redaction",
        description:
          "Session cache seam with in memory test double, error redaction sentinels, and metadata only reads.",
        meta: "ARC-02 · SEC-12 · 0.1.2",
        priority: "P0",
      },
    ],
  },
  {
    id: "backlog",
    title: "Backlog",
    note: "0.1.3 → 0.4+ · gated by release gates",
    cards: [
      {
        title: "A real process wrapper",
        description:
          "Make vault run stream I/O, forward signals, scope injected keys with --only, mask child output, and accept safe secret inputs.",
        meta: "MEM-01–06 · 0.1.3",
        priority: "P0",
      },
      {
        title: "Platform parity and packaging",
        description:
          "Add Linux arm64 and its session cache, package manager installs, and signed, attested releases with an SBOM.",
        meta: "0.2.0",
        priority: "P1",
      },
      {
        title: "Scoped agent broker",
        description:
          "A stdio only broker with explicit grants, approvals, TTLs, and audit, only after the independent security review closes.",
        meta: "0.3.0 · G3",
        priority: "P1",
      },
      {
        title: "Longer bets",
        description:
          "Hardware backed keys, optional metadata confidentiality, deeper ecosystem interoperability, and other evidence gated work.",
        meta: "0.4+",
        priority: "P3",
      },
    ],
  },
  {
    id: "completed",
    title: "Completed",
    note: "v0.1.1 shipped 2026-12-29; v0.1.0 baseline shipped 2026-12-26",
    cards: [
      {
        title: "Stage 0 capability evidence",
        description:
          "Recorded G0 verdicts for toolchain, SQLite, file modes, processes, JSON, fixtures, keychain, and signing.",
        meta: "v0.1.1",
      },
      {
        title: "Keychain and file mode hardening",
        description:
          "Disabled Keychain caching and Touch ID helper execution, removed argv secrets, and enforced 0600 file modes with symlink rejection.",
        meta: "v0.1.1",
      },
      {
        title: "Release and supply chain baseline",
        description:
          "Fail closed installer checksums, pinned Actions and Blood installer, protected release environment, and release notes from the changelog.",
        meta: "v0.1.1",
      },
      {
        title: "Truth, trust, and community baseline",
        description:
          "Threat model, security checklist, compatibility policy, claims check, SECURITY, contributing guide, code of conduct, templates, and site CI.",
        meta: "v0.1.1",
      },
      {
        title: "v0.1.0 local vault",
        description:
          "Nine Blood packages, one SQLite file, projects, environments, secret versions, and FTS5 metadata search.",
        meta: "v0.1.0",
      },
    ],
  },
];
