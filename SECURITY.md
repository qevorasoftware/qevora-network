# Security Policy

## Supported versions

Security fixes are applied to the current development line on `main`.
Production-readiness requirements (tested isolation, backup/restore,
monitoring, edge redundancy, incident response, resource controls, failure
recovery) are defined in the specification and tracked by milestone; a
release is not production-ready just because the dashboard looks complete.

## Reporting a vulnerability

**Do not open a public issue for security vulnerabilities.**

Report privately by opening a GitHub **security advisory** on this
repository ("Security" tab → "Report a vulnerability"), or contact the
repository maintainers through the private advisory channel with:

- A description of the issue and its impact.
- Steps to reproduce (proof-of-concept if possible).
- Any suggested remediation.

We aim to acknowledge reports promptly, investigate, and coordinate a fix
and disclosure timeline with you. Credit will be given for confirmed
reports unless you prefer anonymity.

## Security requirements for contributors

Security is a release blocker, not an optional later enhancement. The
non-negotiable rules for code in this repository:

- **No secrets in Git.** Never commit secrets, API keys, private keys,
  passwords, production data, user uploads, or `.env` files. Provide
  `.env.example` with placeholders only. Secret scanning runs in CI.
- **Validate all inputs.** Validate archive extraction paths (reject path
  traversal), enforce upload size and file-count limits, and validate all
  API inputs.
- **Authorize everything.** Enforce ownership-scoped authorization on every
  query; tenant isolation between all user workloads is mandatory.
- **Isolate untrusted code.** Tenant workloads run in least-privilege
  containers with resource and network limits. No privileged containers.
  Never expose the host filesystem or Docker socket to tenant workloads.
- **Use parameterized database queries.** No string-built SQL.
- **Secure browser interactions.** Secure cookies, appropriate security
  headers, CSRF protection where applicable, rate limiting and login abuse
  protection.
- **Protect credentials.** Secrets manager or OS-protected secret store.
  Signed node enrollment and revocable credentials. Signed update packages
  for the node agent.
- **Audit privileged actions.** Every privileged action creates an audit
  event. Never log passwords, tokens, or secrets.
- **Keep dependencies clean.** Lockfile-pinned installs, dependency
  vulnerability scanning in CI.

See the [threat-model outline](docs/security/threat-model.md) for the
current threat inventory and its expansion plan.

## Incident response and node revocation

The incident-response and node-revocation procedure is part of
[Milestone 9](docs/planning/implementation-plan.md) scope and will be
documented in `docs/operations/` as it is implemented. Until then, treat any
suspected node compromise as: quarantine the node via the control plane
(pause/revoke), revoke its credentials, and remove it from routing before
investigation of the incident.
