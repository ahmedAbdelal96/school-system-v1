# Skill maintenance and controlled extensibility

This skill is a persistent repository engineering tool. Make it richer as the project evolves while keeping the entrypoint concise and the rules internally consistent.

## How to extend
1. Modify SKILL.md only for activation, rule hierarchy, non-negotiable invariants, workflow and reference routing.
2. Add narrow `references/<topic>.md` files for recurring issues (e.g., transport-child-safety, provider-specific gateways, accounting reconciliation, PostgreSQL query plans, release rollback). Avoid speculative content.
3. Update SKILL.md reference router when adding a reference. Every reference must be relative and exist.
4. Put reusable forms under `assets/`. Do not paste huge checklists into every task prompt.
5. Record previous defects as dated **risk probes** in risk-watchlist.md, then track verified work in issues/PRs and regression suites. A fixed bug must not remain described as current.
6. Never incorporate child records, credentials, secrets, live customer identifiers or private environment URLs.
7. Verify correspondence with `docs/constitution/SMART_SCHOOL_CONSTITUTION.md` and the sibling frontend skill. Resolve disagreements through deliberate documented decision rather than silent overwrite.
8. Review references on dependency upgrades (NestJS/Prisma/Jest), new modules, incidents and changed business states. Remove stale command names and non-existent paths.
9. Preserve reviewable Git history; update root/backend AGENTS links and document notable changes in changelog.
10. If a checklist is not practically executable, improve the command/test strategy rather than mark it PASS on paper.

## Change log
- 2026-11-13 v1.0 — Initial NestJS school backend architecture skill: source-of-truth, RBAC and record ownership, school isolation, transaction/financial integrity, pagination, safe migrations, webhook/outbox/files, test evidence, historical risk probes and frontend handoff.
