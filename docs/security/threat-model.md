# Qevora Network — Threat Model (Outline)

**Status:** Outline (Milestone 0). To be expanded with each milestone as
the corresponding components are designed and tested (spec §9).

**Scope:** control plane, node agent, edge/routing, storage, tenants
(website owners and their visitors), and node operators. Spec §9 states
security is a release blocker, not an optional later enhancement.

## 1. Assets

| Asset | Sensitivity |
|---|---|
| User accounts, sessions, password hashes | High |
| Website source archives and deployed workloads | High |
| Storage objects and manifests (all tenants' data) | High |
| Node credentials, enrollment tokens, signed artifacts | High |
| DNS provider and ACME credentials | High |
| Database metadata (ownership, billing-adjacent state) | High |
| Audit logs | Medium (must not leak secrets) |
| Node host resources (CPU, disk, network, OS) | High |

## 2. Trust boundaries

1. **Visitor → public edge** (not in local/MVP mode; added with Milestone 7+).
2. **Edge/routing → node workloads** (control of traffic routing).
3. **Control plane API → tenants** (authentication, authorization, validation).
4. **Control plane → node agent** (commands, workload artifacts; the agent
   trusts only signed, policy-compliant instructions).
5. **Node agent → host OS** (the agent never exposes the host to tenants).
6. **Tenant workload → storage** (objects must be inaccessible across tenants).

## 3. Threats and mitigations (summary)

| Threat | Mitigation | Enforced from |
|---|---|---|
| Account takeover, credential stuffing | Modern password hashing, rate limiting, login abuse protection, secure sessions | M2 |
| Cross-tenant data access via API | Ownership-scoped authorization on every query; cross-tenant access tests | M2 |
| ZIP path traversal, zip-bomb, oversized uploads | Safe-extraction validation, size/file-count limits, quarantine; automated tests | M2–M3 |
| Remote code execution from uploaded sites | Container isolation, no privileged containers, resource + network limits | M3 |
| SSRF / egress abuse from workloads | Default-deny egress, metadata-endpoint protection | M3+ |
| Node impersonation / token theft | Per-request authentication, signed enrollment, revocable credentials | M4 |
| Node agent used as pivot to host | Outbound-only channels, no remote shell, OS secret storage, least privilege | M4 |
| Secrets in Git / config | `.env.example` only, secret scanning in CI, OS-protected secret storage | M1+ (policy), scanning CI |
| Storage corruption / replica loss | SHA-256 content addressing, verified writes/reads, manifests, repair workflow | M6 |
| Routing to failed/unhealthy nodes | Health checks, failure thresholds, cooldowns, recovery checks; failover simulation tests | M5 |
| Certificate/key compromise | ACME staging-first, private-key protection, expiry monitoring, revocation workflow | M7 |
| Logs leaking secrets | Structured logger with redaction; no passwords/tokens in logs | M1+ |
| Dependency vulnerabilities | Lockfile-pinned installs, dependency scanning in CI | M1+ |

## 4. Non-negotiable rules (spec §9)

- Never expose the host filesystem or Docker socket to tenant workloads.
- Never allow a website owner to control another user's node.
- Node operators must be able to see and stop workloads using their resources.
- No privileged containers for untrusted workloads.
- Audit every privileged action.
- No fake green states: local mode must never present public SSL/DNS/hosting
  as active.

## 5. Expansion plan

Full STRIDE-style analysis, abuse-case catalog, and per-milestone test
matrix will be added to this document as each component is designed:
auth (M2), deployment (M3), node agent (M4), scheduler/routing (M5),
storage (M6), domain/TLS (M7). See
[../planning/implementation-plan.md](../planning/implementation-plan.md) §4
for the accompanying test strategy.
