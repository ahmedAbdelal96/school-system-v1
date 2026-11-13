## Phase 00 – Foundation

Purpose: Ensure core platform readiness (config, logging, errors, DB, Swagger, health).

### Modules/Areas

- Config (`src/config/*`), Logger, Exception filter, Prisma, Seeds, Swagger, Health.

### Build Sequence

1. Verify `.env` per `docs/02-ENV_SETUP.md` (all secrets present)
2. Prisma: schema, migrations, seed (`prisma/seed/`), PrismaService health
3. Logger + exception filter registered globally
4. Swagger in `main.ts` with JWT bearer, tags for existing modules
5. Health endpoint (liveness/readiness)

### Cross-Cutting

- Consistent error taxonomy, `AppLoggerService` usage, request IDs
- CI step: `npm run build && npx prisma migrate deploy`

### Data/Seed Notes

- Create baseline roles/permissions, super admin, demo school

### Exit Criteria

- App boots cleanly; Swagger served; seed runnable; health endpoints return 200

### Verification

- `npm run build`, `npm run start:dev`, open `/api/docs`, run seed
