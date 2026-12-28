# Smart School Backend — Agent Entry Point

Applies to all backend work under `nestjs-school-api-v1/`, including tests, Prisma migrations, queue processors, integrations and backend API contracts.

1. Follow root `AGENTS.md`, `docs/constitution/SMART_SCHOOL_CONSTITUTION.md`, current PRD/ADR and existing implementation.
2. **Activate `../.agents/skills/school-backend-architect/SKILL.md`** for every backend task; consult only the relevant focused references and its task/completion templates.
3. Code, schema, tests and runtime establish facts; historical roadmap statuses are not current proof.
4. Preserve explicit actor/permission, school + record ownership, sensitive student data, transaction/financial truth, safe migrations, queue idempotency, bounded pagination and current frontend API compatibility.
5. Use `../.agents/skills/school-frontend-architect/SKILL.md` when changing frontend components or cross-portal journeys.
6. Follow the owner-confirmed seed-only local development policy in root `AGENTS.md`: use the existing local environment and fixtures for relevant work/tests without requiring a new database or repeated permission. Check the actual target before data-changing operations; do not apply the seed-only assumption to other environments. Do not commit secrets or claim unexecuted verification.
7. **Branch policy:** work and push on `dev` / `origin/dev` only; never push `main` without explicit user authorization. Preserve the current local working tree, inspect branch/remote before changes, and report the pushed SHA.
8. Own the task through implementation, negative/concurrency tests as relevant, documentation and an evidence-based report. Never declare the entire module complete solely by the new code/tests.

This guidance complements, and does not replace, CONST-001.
