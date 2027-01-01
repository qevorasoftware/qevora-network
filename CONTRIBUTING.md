# Contributing to qevora-network

Thanks for helping build Qevora Network. This guide describes the expected
workflow. The project is in its planning/early-build phase; follow the
milestone order in [docs/planning/implementation-plan.md](docs/planning/implementation-plan.md)
and keep changes small and reviewable.

## Setup

- Platform: Windows 10/11 is the primary target; other OSes are fine for
  development where tooling allows.
- Prerequisites: Git, Node.js LTS, pnpm (via Corepack), Docker Desktop +
  WSL2 (required from Milestone 3 onward), PostgreSQL (provided via the
  local dev stack in Milestone 1+).
- Install dependencies at the repo root:

  ```powershell
  pnpm install
  ```

## Workflow

1. **Branching.** `main` is stable and protected. Create a feature branch
   for your work: `feature/<name>` or `fix/<name>`. A `develop`
   integration branch may be introduced if the team needs it.
2. **Small scope.** Implement one milestone task (or smaller) per PR. Do not
   mix unrelated changes.
3. **Tests and docs.** Add or update tests and documentation with your
   change. Documentation must distinguish **implemented**, **experimental**,
   **planned**, and **unavailable** features.
4. **Quality gates** — run these locally before pushing (exact commands are
   the same as CI):

   ```powershell
   pnpm lint
   pnpm typecheck
   pnpm test
   pnpm build
   ```

   Report actual results. Never claim passing results that were not observed.
5. **Review the diff** for secrets and unrelated changes before committing.
6. **Commit** with a clear, scoped message.
7. **Push and open a pull request** against `main` (or the appropriate base).
8. **Merge only after** review approval and passing required checks.

## Secrets policy

Never commit secrets, API keys, private keys, passwords, production data,
user uploads, or `.env` files. Configuration placeholders live in
`.env.example` only. If you need credentials for local development, generate
them locally and keep them out of Git.

## Security issues

Do not open public issues for security vulnerabilities. Follow
[SECURITY.md](SECURITY.md).

## Architecture decisions

Significant design choices are recorded as ADRs in
[docs/architecture/decisions/](docs/architecture/decisions/README.md). If a
change alters a foundational decision, add an ADR and reference it in the PR.
