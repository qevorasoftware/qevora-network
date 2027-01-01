# qevora-network

A self-hostable, community-powered hybrid hosting platform: publish websites
and applications through a central control plane while participating Windows
computers contribute compute and storage under explicit owner consent.

> **Status: Planning phase (Milestone 0).** This repository currently contains
> planning documentation only. No application code, tests, or external services
> (DNS, SSL, cloud, public hosting) are configured or operational. Feature
> status throughout this repository uses: **implemented**, **experimental**,
> **planned**, **unavailable**.

## Product vision

- **Self-hosted first:** clone, install on a supported Windows PC, and run a
  local Qevora instance — no paid cloud account required for the basic
  development environment.
- **Modular services** with clear APIs; the control plane is separable from
  worker nodes.
- **Consent and safety first:** explicit operator consent for shared
  resources, isolated containerized workloads, no arbitrary remote execution
  on node hosts.
- **Honest limits:** no promise of unlimited free hosting or guaranteed
  uptime. Users can always see which machine stores and serves their data.

## Documentation

- [Repository audit](docs/planning/repository-audit.md) — what exists, what is
  missing, risks and dependencies (Milestone 0)
- [Implementation plan](docs/planning/implementation-plan.md) — proposed monorepo
  layout, milestone roadmap, test strategy, open decisions
- [Architecture decisions (ADRs)](docs/architecture/decisions/README.md)
- [Threat model outline](docs/security/threat-model.md)
- [Contributing](CONTRIBUTING.md) · [Security](SECURITY.md)

## Roadmap (proposed)

| Milestone | Scope | Status |
|---|---|---|
| 0 | Repository audit, ADRs, threat-model outline, plan | **Complete (this change)** |
| 1 | Local development foundation: monorepo, dashboard shell, API skeleton, local PostgreSQL, Windows scripts, CI | Planned |
| 2 | Accounts, roles, website CRUD, upload validation | Planned |
| 3 | Single-node static hosting: ZIP deploy, localhost preview, rollback | Planned |
| 4 | Windows node agent: enrollment, heartbeats, operator controls | Planned |
| 5 | Multi-node scheduling and health-aware routing | Planned |
| 6 | Distributed storage: manifests, checksums, replication, repair | Planned |
| 7 | Domain management and TLS (ACME) | Planned |
| 8 | Dynamic runtimes (PHP, Node.js, Python, WordPress) | Planned |
| 9 | Hybrid cloud and production hardening | Planned |

The MVP (Milestones 1–3) runs entirely on one local Windows PC and requires no
public domain, DNS, SSL, or external cloud services.

## Quick start

Not yet available — Milestone 1 will provide `scripts/setup.ps1`, `start.ps1`,
and `stop.ps1` for a one-command local setup, with `doctor.ps1` for
prerequisite diagnostics. Target local endpoints after Milestone 1:
dashboard `http://localhost:3000`, API `http://localhost:4000`.

## License

Not yet selected — see open decision 12 in the
[implementation plan](docs/planning/implementation-plan.md). No license
applies until a `LICENSE` file is added.
