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

### Independent follow-up review — 2026-11-13 (commit `3a7bba20`)

Source integrity itself is repaired in the tracked Git tree. The following are **separate existing-code findings or verification gaps** discovered while reviewing the newly tracked implementation, not regressions introduced by the source-tracking patch. Runtime exploitability is not established by this static review:

| Probe | Static code evidence | Required test / next action |
|---|---|---|
| UPLOADS-AUTHZ | `uploads.controller.ts` uses class-level `@Auth()` with no operation-level roles/permissions for upload list, stats, detail and restore; `uploads.service.ts` restore does not check `uploadedBy`; list/detail include uploader metadata and file path | Real HTTP negative matrix for wrong role, unrelated school actor, wrong resource owner and unauthorized restore; apply explicit least privilege |
| UPLOADS-PRIVATE-URL | `src/main.ts` serves `/uploads/` statically, and `local-storage.provider.ts` returns ordinary direct URL from `getSignedUrl`; `Private` accessLevel alone does not enforce download authorization | Create synthetic private fixture and attempt anonymous direct GET; implement deny-by-default private object delivery and tests if reproduced |
| UPLOADS-PATH-INPUT | Upload `relatedEntity` is free text and becomes a storage folder via `path.join(uploadDir, options.folder)`; no containment check was visible. `deleteFileByUrl` has fallback deletion by URL/path with no explicit school context | Input validation/path containment, malicious traversal unit+integration tests and call-site ownership audit, without risking user files |
| UPLOADS-PAGING | `QueryUploadsDto` page/limit has type conversion but no `@IsInt`, `@Min`, `@Max`; `includeDeleted` uses `@Type(() => Boolean)` for query params | Test invalid/oversized limits and string `false`, enforce shared bounded DTO, ensure deleted records not unexpectedly included |
| INSTALL-LIFECYCLE | Audit documents clean checkout success only under `npm ci --ignore-scripts`; normal `npm ci` postinstall did not complete on Windows | Reproduce and isolate package lifecycle hang with safe logs and a regular `npm ci` on supported environment; document verified toolchain and fix if project-specific |
| CI-ROOT | Still no root `.github/workflows/` discovered; no GitHub Actions run associated with delivery SHA | Implement/review root hard-gate workflow on dev; prove actual push/PR run |

Priority: secure file access and record ownership before broad release; do not assume successful build means private files are safe. Keep these findings scoped to future tested fixes, not part of source-tracking task closure.

### Uploads security hardening closure — 2026-11-13

The following probes were reproduced on the `dev` baseline and closed by the uploads hardening implementation. The final commit is recorded in the completion audit and delivery report.

| Probe | Verified finding | Regression evidence | Status |
|---|---|---|---|
| UPLOADS-AUTHZ | Missing operation-level authorization and ownership checks allowed policy gaps on metadata/content/lifecycle operations | `uploads-access-policy.service.spec.ts`; `uploads-security.integration.spec.ts` wrong-owner, cross-school, wrong-role, and pagination cases | CLOSED — delivery commit pending |
| UPLOADS-PRIVATE-URL | Static `/uploads/` exposure and raw URL delivery bypassed authorization | `uploads-security.integration.spec.ts` direct legacy URL 404, private public-route denial, and linked public branding 200 | CLOSED — delivery commit pending |
| UPLOADS-PATH-INPUT | User-controlled metadata/path values lacked centralized containment | `local-storage.provider.spec.ts` traversal/absolute-path cases; provider realpath containment | CLOSED — delivery commit pending |
| UPLOADS-PAGING | Pagination bounds and boolean query parsing were incomplete | `query-uploads.dto.spec.ts`; HTTP invalid pagination 400 | CLOSED — delivery commit pending |

Residual watch: cloud storage adapters must implement the new authenticated `read` contract before activation; no cloud adapter is enabled in this change.
