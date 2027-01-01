# ADR 0003 — S3-compatible object storage with adapter interface

**Status:** Proposed
**Date:** 2027-01-01
**Context:** Spec §6 (Storage) requires an S3-compatible object storage
API for the first implementation, a local MinIO (or compatible) service
for development/testing, content-addressed object IDs with SHA-256
checksums, and a storage adapter interface so a future distributed
backend can be added. Spec §8.7 requires verification after transfer and
on read, replica tracking, repair, and no unverified-write durability.

**Decision:**

- The storage abstraction is an **adapter interface**; the first
  implementation targets the **S3 API**.
- Local development and tests use **MinIO** (or an equivalent
  S3-compatible service) running in the dev compose stack — no paid
  cloud account is required (spec §1).
- Objects are **content-addressed** by SHA-256 ID. Every write is
  verified (size + checksum) before it is recorded as durable; every read
  is verified on read.
- Deployment manifests and object metadata live in PostgreSQL
  (`StorageObject`, `StorageManifest`, `StorageReplica` per spec §16),
  while blob content lives in object storage.
- A future distributed backend (community-node replication, IPFS for
  immutable content distribution) is added behind the same adapter
  interface. IPFS is **not** treated as a complete mutable-hosting or
  database solution (spec §6).

**Consequences:**

- Pros: S3 is a well-understood, widely implementable API; MinIO makes
  local development and CI self-contained; the adapter boundary keeps the
  distributed implementation from leaking into application code.
- Cons: two storage concepts (S3-compatible blobs + relational metadata)
  must stay consistent; durability semantics must be enforced in
  application code, not assumed from the storage backend.
- Capacity reporting must show physical capacity vs. usable capacity
  after replication overhead (spec §2, §8.7).

**Alternatives considered:**

- *Direct filesystem storage:* rejected — it would not satisfy the
  distributed adapter requirement and would tie the control plane to a
  single host's disk.
- *IPFS-only storage:* rejected for the first implementation — immutable
  content distribution only; mutable website hosting and database
  persistence need the S3 model.
