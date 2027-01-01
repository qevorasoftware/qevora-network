# ADR 0001 — Monorepo tooling: pnpm workspaces + Turborepo

**Status:** Proposed
**Date:** 2027-01-01
**Context:** Spec §6 recommends Next.js (frontend), NestJS (backend), and a
monorepo structure (§7) with shared packages (`api-contracts`,
`shared-types`, `config`, `logger`, `security`, `test-utils`). The
repository is empty, so the tooling choice is free now and expensive to
change later.

**Decision:**

- **pnpm** (via Corepack, version pinned in `package.json`) as the
  package manager: fast, disk-efficient, strict peer-dependency handling,
  and first-class workspace support.
- **pnpm workspaces** (`pnpm-workspace.yaml`) as the workspace
  definition.
- **Turborepo** as the build/task orchestrator for lint, typecheck, test,
  and build pipelines with caching, keeping per-app and per-package tasks
  uniform.

**Consequences:**

- Pros: single lockfile, reproducible CI, shared types enforced by
  workspace dependencies, incremental adoption of services.
- Cons: contributors must enable pnpm (Corepack), and Turborepo adds a
  build-tool dependency. `doctor.ps1` must check and explain this.
- The shared `packages/` tree is the contract boundary: apps depend on
  packages, services depend on packages, and no app reaches into another
  app's internals.

**Alternatives considered:**

- *npm/yarn workspaces:* acceptable but slower and less strict than pnpm
  at the scale of a growing service tree.
- *Nx:* more powerful generators, but heavier configuration for a project
  that is currently a single dashboard + API; Turborepo is the lighter
  fit for the first milestones. Can be revisited if the service count
  grows substantially.
