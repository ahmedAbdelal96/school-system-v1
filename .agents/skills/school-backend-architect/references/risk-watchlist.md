# Historical risk watchlist — verify against current checkout

**Reviewed 2026-11-13.** These are code-review probes, NOT verified runtime failures or guaranteed remaining defects. Reinspect latest code, reproduce with targeted tests and mark status/date/commit. Keep this file as risk triage rather than an eternal claim of broken code.

| Probe | Observed reason to investigate | Required evidence |
|---|---|---|
| BUILD-SOURCE | Root `.gitignore` includes `**/uploads/`; imported `src/modules/operations/uploads/uploads.module.ts` did not appear in reviewed GitHub tree | Clean clone build, tracked source audit and safe ignore exception |
| AUTH-ROLE-RESOURCE | Global JWT guard exists but controller routes (notably Students and Users) had possible gaps in method-level role/permission/ownership metadata | Route inventory, wrong-role/wrong-child HTTP tests, absence of data mutation |
| WEBHOOK-INGRESS | FeesFinanceController class-level `@Auth` plus method-level `@Public()` on digital tuition callback may cause global RoleGuard to reject anonymous provider | Actual HTTP webhook valid/invalid signature reaching verifier, deduped posting |
| PRIVATE-FILES | Application `main.ts` exposes `/uploads/` static assets, while student attachments may be private | Anonymous direct file URL test, cross-school download/delete tests |
| TENANT-RAW | Prisma scoped extension excludes several models and does not cover all raw SQL, jobs or nested paths; no DB RLS proven | Cross-tenant entity/aggregate/bulk/worker/integration tests |
| TIMETABLE-CONCURRENCY | Timetable conflict validation was outside create transaction; parallel overlaps may both succeed | Concurrent conflicting insert with exactly one surviving, DB constraint/lock proof |
| PLACEMENT-VOLUME | Pending student placement query may be unbounded and class counts may produce N+1; enrollment capacity needs separate atomicity review | Paging/EXPLAIN/load tests + capacity race test |
| ATTENDANCE-TRUTH | Attendance and ClassAttendance models coexist; report and event canonical source must be demonstrated | End-to-end one-event consistency across all reports/notifications |
| ACTIONS-GATE | Backend GitHub workflow under nested .github rather than repo root | Confirm real run from root with hard fail gates |

For each verified issue: record owner, severity, reproduction, test, safe fix, commit and regression evidence in engineering task. Once fixed, retain test and mark closed rather than deleting historical context. Do not convert speculation into certainty.

### BUILD-SOURCE investigation record — 2026-11-13

- **Status at baseline:** Confirmed P0 on `main` at `d3b9f113edf2f967db8893b0bab95d51c65d1f95`.
- **Reproduction:** The root `.gitignore` rule `**/uploads/` matched all six files under `nestjs-school-api-v1/src/modules/operations/uploads/`; `git status --ignored` reported the source directory and `git ls-files` returned no tracked files for it. A clean local clone therefore omitted the directory, and `npm run build` failed with eight `TS2307` missing-module errors from `AppModule`, Users, Schools and Students consumers.
- **Related reproducibility finding:** The tracked lockfile was out of sync with `package.json`; `npm ci` failed before build with missing/invalid webpack dependency entries. This is part of the same clean-checkout release gate and must be fixed with the package manager, not by relying on local `node_modules`.
- **Required closure evidence:** Precise runtime-only ignore rules, all six source files tracked, `npm ci`, Prisma generation, typecheck, Nest build and relevant tests from a fresh isolated checkout. Record the resulting commit and residual private-static-file risk separately.
- **Resolution commit:** `a2b0165d1540b786b2b630b328a2853f7028e657` replaced the broad rule with `/uploads/` and `/nestjs-school-api-v1/uploads/`, tracked all six application source files plus a focused regression suite, and synchronized `package-lock.json` with `package.json`.
- **Post-fix evidence:** Fresh checkout contained seven uploads paths (six source files plus the regression test); `npm ci --ignore-scripts`, Prisma generation, `npx tsc --noEmit`, `npm run build`, focused uploads tests (2/2), and the full unit suite (82 suites / 420 tests) passed. Full npm lifecycle scripts remain a release-environment blocker because a dependency `postinstall` did not complete in this Windows run; full lint retains pre-existing failures. The separate PRIVATE-FILES probe remains open because this task did not redesign static `/uploads/` serving.
