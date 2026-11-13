# Backend Source Integrity Audit

**Date:** 2026-11-13
**Baseline:** `main` at `d3b9f113edf2f967db8893b0bab95d51c65d1f95`
**Implementation commit:** `a2b0165d1540b786b2b630b328a2853f7028e657`
**Scope:** P0 backend source tracking and clean-checkout reproducibility

## Root cause

The repository-root `.gitignore` used `**/uploads/`. On the actual local checkout, `git check-ignore --no-index` matched all six files under `nestjs-school-api-v1/src/modules/operations/uploads/`, even though that directory is application source imported by `AppModule`, Users, Schools and Students modules. `git ls-files` returned no paths for the source directory, and a clean clone omitted it. The baseline clean clone then failed `npm run build` with eight `TS2307` missing-module errors.

The baseline lockfile was also not reproducible with the existing `package.json`: `npm ci` reported missing and invalid webpack-related entries. The local workspace masked both defects because ignored source and an existing `node_modules` directory were present.

## Changes implemented

- Replaced the broad upload ignore with precise runtime-data rules: `/uploads/` and `/nestjs-school-api-v1/uploads/`.
- Tracked the six existing uploads source files without changing their implementation or API paths.
- Synchronized `nestjs-school-api-v1/package-lock.json` using npm's package-manager resolution.
- Added `uploads.service.spec.ts` covering authenticated school scoping and owner-only soft deletion before transaction execution.
- Strengthened the backend reliability skill with source/runtime separation and clean-checkout requirements.
- Added this audit and the implementation plan under `docs/superpowers/plans/`.

## Architecture and security review

The change does not alter controllers, routes, DTO contracts, storage providers, Prisma models, transactions, guards, ownership logic, or frontend API consumers. The existing `UploadsModule` still imports storage, Prisma and counters modules and exports `UploadsService`. The new tests verify the current school filter and owner check. Runtime upload data remains excluded.

The existing static `/uploads/` serving behavior was not changed. Its private-file exposure risk remains tracked separately as `PRIVATE-FILES`; this P0 source-integrity fix does not claim that risk is resolved.

## Verification evidence

| Check | Environment / command | Result | Evidence |
|---|---|---|---|
| Baseline source audit | Local checkout; `git check-ignore --no-index`, `git ls-files` | PASS (reproduced defect) | Six source files ignored; zero tracked uploads source files. |
| Baseline clean build | Isolated clone of baseline; `npm install --ignore-scripts`, `npx prisma generate`, `npm run build` | FAIL (expected RED) | Build failed with eight missing-module `TS2307` errors. |
| Baseline dependency install | Isolated baseline clone; `npm ci` | FAIL (expected RED) | Lockfile mismatch: missing/invalid webpack dependency entries. |
| Local Prisma/type/build | Working tree; `npx prisma validate`, `npx prisma generate`, `npx tsc --noEmit`, `npm run build` | PASS | All commands exited 0. |
| Focused regression | Working tree and clean checkout; `npm test -- --runInBand src/modules/operations/uploads/uploads.service.spec.ts` | PASS | 1 suite, 2 tests passed. |
| Clean dependency install | Fresh checkout at `a2b0165`; `npm ci --ignore-scripts --no-audit --no-fund` | PASS | 1,006 packages installed from the tracked lockfile. |
| Clean Prisma generation | Fresh checkout; `npx prisma generate` | PASS | Prisma Client 6.19.1 generated. |
| Clean schema validation | Fresh checkout; PowerShell `$env:DATABASE_URL='postgresql://placeholder:placeholder@localhost:5432/school_system'; npx prisma validate` | PASS | Schema valid; no database connection or mutation. Without the variable, Prisma correctly returned P1012. |
| Clean typecheck | Fresh checkout; `npx tsc --noEmit` | PASS | Exit code 0. |
| Clean production build | Fresh checkout; `npm run build` | PASS | Exit code 0. |
| Full unit suite | Fresh checkout; `npm run test:unit -- --runInBand` | PASS | 82 suites, 420 tests passed. |
| Full lint | Working tree; `npm run lint` | FAIL (pre-existing baseline) | 1,174 errors and 210 warnings across unrelated existing files; no unrelated lint cleanup included. |
| Full npm lifecycle scripts | Fresh checkout; `npm ci --no-audit --no-fund` | BLOCKED | Dependency `node scripts/postinstall.js` produced no completion after repeated waits and was interrupted with SIGINT; `npm ci --ignore-scripts` is the reproducible installation used for build proof. |
| Database integration / migrations | Not run | NOT RUN | No disposable Postgres/Redis environment was authorized or required; no destructive DB command was executed. |
| GitHub Actions run | Not observed | NOT RUN | Local source/build evidence only; CI workflow status was not asserted. |

## Clean-checkout result

The tracked repository independently contains the uploads source and can install dependencies with the tracked lockfile using `npm ci --ignore-scripts`, generate Prisma Client, typecheck, build, and run the full unit suite without ignored local source. Full npm lifecycle scripts still require follow-up investigation outside this focused source-integrity task.

The backend has no `.env.example` file; the tracked `.env.redis.example` is present. Validation therefore requires an explicitly supplied non-secret `DATABASE_URL` in a fresh environment, as shown above. No local `.env` file was committed.

## Skill updates

`.agents/skills/school-backend-architect/references/integrations-reliability.md` now explicitly separates runtime upload data from `src/**/uploads/` application source and requires clean-checkout proof. The risk watchlist records the confirmed baseline, resolution commit, evidence, and residual private-file risk.

## Git delivery

- Branch: `main`
- Implementation commit: `a2b0165d1540b786b2b630b328a2853f7028e657`
- Remote: `origin` (`https://github.com/ahmedAbdelal96/school-system-v1.git`)
- Final delivery commit: `0137f1186c5c98b7c902bcd8c8228547ce4ed8e3`
- Push: succeeded to `origin/main`; remote SHA matches local SHA

## Verdict

**READY FOR REVIEW** — The P0 source-tracking defect and lockfile reproducibility defect are fixed and proven by an isolated checkout. Full npm lifecycle postinstall, full lint, database integration, and observed CI remain explicitly outstanding.
