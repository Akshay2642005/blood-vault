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
    note: "0.1.4 CLI daily driver · next",
    cards: [
      {
        title: "A real process wrapper",
        description:
          "Make vault run stream I/O, forward signals, scope injected keys with --only, mask child output, and accept safe secret inputs.",
        meta: "MEM-01–06 · 0.1.4",
        priority: "P0",
      },
      {
        title: "Transfer and metadata round trips",
        description:
          "Safe export and import quoting, deterministic transfer formats, atomic import, and formatting tests across env, JSON, and YAML.",
        meta: "DAT-06 · 0.1.4",
        priority: "P0",
      },
      {
        title: "CLI contract and script mode",
        description:
          "Single command table, JSON and error schema, global verbose and quiet flags, doctor and status, dynamic completion, and accessibility flags.",
        meta: "DX-01–06 · 0.1.4",
        priority: "P0",
      },
      {
        title: "Release provenance and platform stance",
        description:
          "Artifact attestations, CycloneDX SBOM, checksum verification docs, and a verified Linux and macOS smoke matrix.",
        meta: "SUP-03/09 · 0.1.4",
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
    note: "v0.1.3 shipped 2027-01-01; v0.1.2 shipped 2027-01-01; v0.1.1 shipped 2026-12-29; v0.1.0 shipped 2026-12-26",
    cards: [
      {
        title: "Keychain sessions and Touch ID",
        description:
          "Signed macOS helper for TTL Keychain sessions, Touch ID enrollment with register, unlock --ttl, lock, lock --forget, and password fallback.",
        meta: "v0.1.3",
      },
      {
        title: "Envelope v2 and verified reads",
        description:
          "Random DEK wrapped by the password key, canonical AAD, KDF descriptor, strict UTF-8, metadata only version paths, and explicit vault upgrade.",
        meta: "v0.1.2",
      },
      {
        title: "Transactional data safety",
        description:
          "Migration ledger with checksums, parse before open for offline commands, transactional secret and project mutations, backup integrity checks, and sidecar cleanup.",
        meta: "v0.1.2",
      },
      {
        title: "Password and session foundations",
        description:
          "15 character passphrase policy with offline blocklist, session TTL policy, SessionCache disabled and in memory adapters, and metadata editing command.",
        meta: "v0.1.2",
      },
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
