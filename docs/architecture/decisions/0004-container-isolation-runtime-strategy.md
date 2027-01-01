# ADR 0004 — Container isolation as the only tenant runtime

**Status:** Proposed
**Date:** 2027-01-01
**Context:** Spec §2 requires that untrusted user code is never executed
directly on the Windows host, using least-privilege isolated
containers/VMs, resource limits, network policies, read-only host mounts
where possible, and a hardened runtime. Spec §9 requires tenant isolation,
no privileged containers for untrusted workloads, resource quotas,
egress restrictions, and never exposing the host filesystem or Docker
socket to tenant workloads. Spec §6 recommends a Docker-compatible runtime
+ WSL2 for local Windows development and a separate hardened production
strategy, with runtime adapters per application type.

**Decision:**

- All deployed workloads (starting with the static runtime in Milestone
  3) run inside **isolated containers** with explicit CPU, memory, disk,
  process, and network limits. **No privileged containers** and **no
  host-path or Docker-socket exposure** to tenant workloads.
- Local development uses **Docker Desktop + WSL2**; production worker
  nodes use a separately documented, hardened runtime strategy.
- Each runtime type (static, PHP, Node.js, Python, WordPress) is a
  versioned, built-and-signed **runtime image**; the node agent downloads
  only verified artifacts (spec §8.5).
- Network policy: default-deny egress from tenant workloads, allow-listed
  by need; cloud metadata endpoints are blocked.
- Docker Desktop / WSL2 licensing implications are documented for node
  operators, with alternatives noted (spec §2).

**Consequences:**

- Pros: tenant isolation and least privilege are enforced at the
  platform boundary rather than by convention; the same isolation model
  applies to local and node deployments.
- Cons: container runtime is a mandatory prerequisite from Milestone 3
  onward; `doctor.ps1` must check it and explain options. Production
  hardening requires additional work (Milestone 9) and must not be
  assumed from local dev configuration.

**Alternatives considered:**

- *Direct process execution on Windows hosts:* rejected — violates
  spec §2/§9 isolation requirements for untrusted workloads.
- *VM-only isolation:* higher overhead and complexity; containers are the
  spec-recommended first implementation, with VMs available as a
  hardening option later.
