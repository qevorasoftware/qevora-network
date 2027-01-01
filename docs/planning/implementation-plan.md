# Qevora Network — Implementation Plan

**Version:** 1.0 (Milestone 0 deliverable)
**Date:** 2027-01-01
**Status:** Proposed — awaiting review before implementation begins
**Related:** [repository-audit.md](./repository-audit.md), [../architecture/decisions/README.md](../architecture/decisions/README.md), [../security/threat-model.md](../security/threat-model.md)

> Status legend: **implemented**, **experimental**, **planned**, **unavailable**. As of this document, nothing is implemented beyond planning artifacts.

---

## 1. Planning approach

The specification (§0, §12, §13) forbids building the full platform in one
unreviewed change. This plan therefore sequences work into small,
reviewable milestones. Each milestone ends with tests, documentation, and
explicit acceptance criteria. Milestones are dependencies-ordered; a
milestone is only started when the previous one's acceptance criteria pass.

## 2. Proposed monorepo structure (initial bootstrap)

Adapted from spec §7, trimmed to avoid empty placeholder services. Services
are created as real code only when their milestone is implemented; the tree
below shows the full target layout, with milestone tags.

```
qevora-network/
├── apps/
│   ├── dashboard/              # Next.js + React + TypeScript + Tailwind (M1 shell, M2+ features)
│   └── api/                    # NestJS + TypeScript REST/OpenAPI (M1 skeleton, M2+ features)
├── packages/
│   ├── api-contracts/          # Shared API types/schemas (M1)
│   ├── shared-types/           # Domain types shared across apps/services (M1)
│   ├── config/                 # Centralized env + feature-flag config (M1)
│   ├── logger/                 # Structured logging, secret-safe redaction (M1)
│   ├── security/               # Auth guards, rate limits, audit event helpers (M2)
│   └── test-utils/             # Test factories, fixtures (M1)
├── services/                   # (created per milestone — no empty placeholders)
│   ├── auth/                   # AuthN/authZ module (M2)
│   ├── node-registry/          # Node enrollment + state (M4)
│   ├── scheduler/              # Placement + resource scheduling (M5)
│   ├── deployment/             # Build/deploy orchestration (M3)
│   ├── domain-manager/         # Domain/DNS workflows (M7)
│   ├── certificate-manager/    # ACME/TLS workflows (M7)
│   ├── edge-router/            # Routing config + health (M3 local, M5 multi-node)
│   ├── storage-manager/        # Object metadata + storage adapters (M6)
│   ├── replication-manager/    # Replication + repair (M6)
│   └── monitoring/             # Metrics/health aggregation (M5+)
├── node-agent/
│   └── windows/                # Windows node agent (M4; local worker in M3)
├── runtimes/
│   ├── static/                 # Static site runtime (M3)
│   ├── php/  nodejs/  python/ # (M8)
│   └── wordpress/              # WordPress template (M8)
├── infrastructure/
│   ├── docker/                 # Dev containers: postgres, minio, etc. (M1)
│   ├── local/                  # Local dev compose + routing config (M1)
│   ├── database/               # Migrations + seeds (M1)
│   ├── monitoring/             # Metrics/dashboards (M5+)
│   └── edge/                   # Reverse proxy configs (M3 local, M5+ production)
├── scripts/
│   ├── setup.ps1               # Prerequisites check + first-time setup (M1)
│   ├── start.ps1               # Start local services (M1)
│   ├── stop.ps1                # Stop Qevora-managed services only (M1)
│   ├── reset-dev.ps1           # Clearly-warned dev reset (M1)
│   ├── doctor.ps1              # Prereq/health diagnostics (M1)
│   └── (uninstall.ps1 later)   # Clean uninstall (M1+)
├── docs/
│   ├── planning/               # Audit + this plan (M0)
│   ├── architecture/           # system-overview, control-plane, node-agent, storage-and-replication, networking-and-edge (M0 outline → M1+ detail)
│   │   └── decisions/          # ADRs (M0)
│   ├── api/                    # OpenAPI docs (M1 skeleton → M2+)
│   ├── security/               # threat-model, node-operator-safety (M0 outline → expand)
│   ├── operations/             # windows-installation, backup-and-restore, troubleshooting (M1+)
│   └── user-guides/            # (M2+)
├── tests/
│   ├── e2e/                    # End-to-end tests (M3+)
│   ├── integration/            # API integration tests (M2+)
│   └── security/               # Isolation, secret-scanning, dependency checks (M3+)
├── .github/workflows/          # CI: lint, typecheck, unit, build, secret/dependency scan, Windows job (M1)
├── .env.example                # Placeholder-only environment template (M1)
├── CONTRIBUTING.md             # (M0)
├── SECURITY.md                 # (M0)
├── LICENSE                     # (open decision, before any public release)
├── CHANGELOG.md                # (M1)
├── package.json                # Root workspace manifest (M1)
└── pnpm-workspace.yaml         # Workspace definition (M1)
```

**Note:** service directories are *not* created empty. `services/*` appears
in the tree above only to show the target layout; directories materialize
when their milestone is implemented.

## 3. Milestone plan

### Milestone 0 — Repository audit and architecture (this PR)

**Deliverables:** repository audit report; ADRs (monorepo tooling,
local-first scope, storage strategy, runtime strategy); threat-model
outline; implementation plan; updated README + CONTRIBUTING.md +
SECURITY.md.

**Acceptance criteria:**
- Existing code and gaps are documented. ✔ (audit §2–§3)
- No unapproved destructive changes. ✔ (documentation only)
- No external service claimed as configured. ✔

### Milestone 1 — Local development foundation

**Deliverables:** pnpm workspace + Turborepo pipeline; dashboard shell;
API skeleton (health/readiness endpoints, OpenAPI scaffold); local
PostgreSQL service (Docker Compose) + initial migrations; `.env.example`;
`scripts/setup.ps1`, `doctor.ps1`, `start.ps1`, `stop.ps1`,
`reset-dev.ps1`; GitHub Actions (lint, typecheck, unit tests, build,
secret + dependency scanning); CI-friendly lockfile.

**Acceptance criteria:**
- A clean Windows PC can follow documented steps and run the local
  application (dashboard `http://localhost:3000`, API `http://localhost:4000`).
- No external domain, cloud, or DNS credentials required.
- Tests pass and actual command output is reported (no fabricated results).

### Milestone 2 — Accounts and website management

**Deliverables:** auth (register/login/logout/me, password hashing,
sessions, CSRF-safe cookies, RBAC roles); websites CRUD; upload validation
(path-traversal rejection, size/file-count limits, quarantine); website
metadata + deployment records.

**Acceptance criteria:**
- User can sign in and create a website record.
- Invalid or malicious archive paths are rejected (automated tests).

### Milestone 3 — Single-node static hosting

**Deliverables:** local worker/node emulation; static runtime (isolated
container); ZIP deploy pipeline; local reverse proxy/routing; deployment
logs + rollback.

**Acceptance criteria:**
- User uploads a static ZIP and views the site locally via a localhost route.
- A deployment can be rolled back to a previous version.

### Milestone 4 — Node registration

**Deliverables:** Windows agent enrollment (one-time token); per-request
authentication; outbound-only secure channel; heartbeats + resource
metrics; operator pause/disconnect/revoke; signed-artifact verification.

**Acceptance criteria:**
- A second Windows PC can enroll securely and report health.
- Operator can pause and revoke the node.

### Milestone 5 — Multi-node scheduling

**Deliverables:** node capability model; resource-aware scheduler with
explainable placement; workload placement across eligible nodes;
health-aware routing with cooldowns and recovery checks.

**Acceptance criteria:**
- A workload can be placed on an eligible node.
- An offline node is detected and removed from routing (failover simulation test).

### Milestone 6 — Distributed storage

**Deliverables:** S3-compatible object storage adapter (MinIO locally);
content-addressed objects (SHA-256); manifests; replication coordinator;
integrity verification; repair workflow.

**Acceptance criteria:**
- A test object is replicated, verified, and recovered after simulated node loss.
- Physical vs. usable capacity (after replication overhead) is reported accurately.

### Milestone 7 — Domain and TLS

**Deliverables:** DNS provider abstraction (local mock first, Cloudflare
optional adapter); domain uniqueness + verification; ACME certificate
lifecycle (staging first); edge TLS configuration.

**Acceptance criteria:**
- An operator configures a real domain and DNS credentials.
- Issuance and renewal are tested against ACME staging before production.

### Milestone 8 — Dynamic runtimes

**Deliverables:** PHP, Node.js, Python runtime adapters; WordPress
template; persistent database instances + uploads; backup/restore policy.

**Acceptance criteria:**
- Each runtime passes its own isolation, persistence, and recovery tests.
- No active-active WordPress failover claim without tests (spec §8.8).

### Milestone 9 — Hybrid cloud and production hardening

**Deliverables:** independent fallback infrastructure; redundant
edge/control plane; database backup + restore drills; monitoring and
alerting; abuse response + operational documentation.

**Acceptance criteria:**
- Documented failure simulations pass.
- Recovery objectives (RTO/RPO) are measured, not guessed.

## 4. Test strategy

Test layers (spec §6, §17). Tests are added **with** each milestone and
reported with exact commands, pass/fail counts, known failures, and
untested behavior.

| Layer | Tooling (planned) | Applied from |
|---|---|---|
| Unit | Vitest (packages, services, validators) | M1 |
| API integration | Supertest against NestJS app + ephemeral PostgreSQL | M2 |
| E2E | Playwright (dashboard flows: sign in → create site → deploy → view) | M3 |
| Security/isolation | Container isolation tests, secret scanning (Gitleaks-style), dependency scan (npm audit / Snyk-equivalent) | M3+ |
| Windows agent | PowerShell Pester tests + agent unit tests | M4 |
| Storage | Checksum verification, replica repair, simulated node-loss recovery | M6 |
| Failover | Node-offline routing simulation | M5 |
| Runtime | PHP/Node/Python isolation + persistence + recovery per runtime | M8 |

**Mandatory regression categories (spec §17):** authentication/authorization,
cross-tenant access, ZIP path traversal, upload limits, deployment
lifecycle, runtime isolation, node enrollment/revocation, heartbeat
timeout, storage checksums, replica repair, node-offline failover,
database backup/restore, domain validation, ACME staging, PowerShell
script tests, secret + dependency scanning.

**CI gates (M1+):** lint → typecheck → unit → build → (M2+) integration →
(M3+) e2e → secret scan + dependency scan on every PR. A separate Windows
runner job validates PowerShell scripts and the agent from M4.

## 5. Unresolved decisions and open questions (spec §19)

No final answers will be invented silently. Options and trade-offs are
recorded here and in ADRs; each needs an owner decision before the related
milestone starts.

1. **Public base domain + DNS provider** — needed before Milestone 7.
   Options: Cloudflare (free tier, good API), another provider adapter.
   *Decision needed:* domain ownership, provider, and who operates it.
2. **Public edge hosting + redundancy** — needed before any public
   hosting. Community PCs alone cannot guarantee availability (spec §2).
3. **First public release scope** — static-only vs. dynamic runtimes.
4. **Container runtime + licensing** for node operators — Docker Desktop
   licensing terms vs. alternatives (spec §2 requires documenting this).
5. **Database hosting model** for WordPress/dynamic sites — single managed
   DB with backups first, replicated later (spec §8.8).
6. **Replication factor / durability guarantees** — target factor and
   recovery objectives for Milestone 6.
7. **Node operator compensation/credits** — none, or a future token/credit
   model.
8. **Abuse handling + acceptable-use policy** — needed before public
   exposure.
9. **Data deletion and retention** — retention policies for metrics, logs,
   deployments, storage objects.
10. **Geographic placement and privacy requirements** — affects node
    scheduling and data residency.
11. **Supported Windows versions and minimum hardware** — formal minimums
    for node operators.
12. **Repository visibility and software license** — repo is currently
    **private** (correct for early development); `LICENSE` is not yet
    chosen. Decision needed before any public release.
13. **Custom domains in first public beta?** — spec §4 says custom domains
    are a later feature; confirm scope.

## 6. Immediate next step

After review of this plan and the accompanying ADRs, implement
**Milestone 1 only**: monorepo bootstrap, dashboard shell, API skeleton,
local PostgreSQL + migrations, Windows scripts, and CI workflows — with
tests and this documentation updated as code lands.
