# ADR 0002 — Local-first MVP before any networked operation

**Status:** Proposed
**Date:** 2027-01-01
**Context:** Spec §13 states the MVP must prove the end-to-end local
hosting workflow on a single Windows PC, with public DNS, public SSL,
global hosting, and multi-node failover explicitly out of scope. Spec §2
warns against implying that a collection of community PCs provides
guaranteed public hosting or uptime.

**Decision:**

All development proceeds local-first:

1. Milestones 1–3 build and prove the single-machine loop: setup scripts,
   dashboard, API, database, static ZIP deploy, localhost preview,
   status/logs, stop/start.
2. Node networking (enrollment, heartbeats, multi-node scheduling,
   distributed storage) only begins in Milestone 4, after the local loop
   is tested.
3. The dashboard and documentation must label state honestly:
   `local`, `planned`, `unavailable`. There is **no** "SSL active" or
   "publicly hosted" state in local mode (spec §8.10).
4. No public endpoint, DNS record, certificate, or cloud service is
   claimed operational until an operator actually configures and tests it.

**Consequences:**

- Pros: the riskiest product assumption (does local hosting work
  end-to-end?) is validated before any distributed complexity; users get
  a working local product quickly.
- Cons: multi-node features arrive later by design; the roadmap must not
  be misread as "network is ready."
- The control plane stays separable from worker nodes (spec §1), so the
  local loop uses the same logical services a distributed deployment will.

**Alternatives considered:**

- *Build the node agent and network first:* rejected — it would validate
  the least-proven assumptions first and could not be exercised without
  the control plane and hosting loop that Milestones 1–3 provide.
