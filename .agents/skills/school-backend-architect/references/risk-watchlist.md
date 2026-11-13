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
