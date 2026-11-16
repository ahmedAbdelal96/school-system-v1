# Historical risk watchlist — verify against current checkout

**Reviewed 2026-11-13.** These are code-review probes, NOT verified runtime failures or guaranteed remaining defects. Reinspect latest code, reproduce with targeted tests and mark status/date/commit. Keep this file as risk triage rather than an eternal claim of broken code.

### Academic calendar/readiness follow-up — 2026-11-16

| Probe | Finding and correction | Evidence/status |
|---|---|---|
| ACADEMIC-CONTEXT-DATE | Several consumers used latest/first active records and fixed cache TTLs. `AcademicContextService` now applies school timezone/date effectiveness, bounded cache, and invalidation. | Focused context/setup tests and real lifecycle HTTP; VERIFIED LOCALLY. |
| ACADEMIC-OVERLAP | Application overlap checks missed enclosing ranges and term active uniqueness was not database-backed. Half-open predicates plus forward PostgreSQL exclusion/unique constraints now close the gap fail-safe. | `20261116120000_academic_calendar_exclusion_integrity`, disposable migrate deploy, repository/term tests; VERIFIED LOCALLY. |
| ACADEMIC-ROLLOVER | Rollover could create an active candidate, assume a numeric year name, and duplicate on retry. It now serializes by school, returns an exact existing candidate, and creates a draft. | `academic-year-bulk.service.spec.ts` 2/2; VERIFIED LOCALLY. |
| SCHOOL-READINESS | Setup status could be reset while current calendar was expired; readiness was not distinct from configuration completion. | Setup service tests and frontend readiness contract; VERIFIED LOCALLY. |
| ACADEMIC-SEED-DRIFT | Egypt seed had fixed 2025/2026 dates and became expired as the reference date advanced. | `SEED_REFERENCE_DATE` calendar builder and downstream fixture wiring; source-verified, seed execution against dev intentionally not run. READY FOR REVIEW. |

### Attendance historical-integrity follow-up — 2026-11-16

| Probe | Finding and correction | Evidence/status |
|---|---|---|
| ATTENDANCE-SNAPSHOT | Daily movement and class attendance could be attributed to mutable current student placement after a class move. | Date-effective `StudentAcademicYears`/`StudentPlacementHistory` resolution and nullable Attendance academic-year/grade/class snapshots; guarded disposable PostgreSQL + real AppModule HTTP historical report test; VERIFIED LOCALLY. |
| ATTENDANCE-DUPLICATE-RACE | Bulk writes used application pre-checks and `skipDuplicates`, allowing silent partial outcomes. | Transaction locks, explicit conflict handling, no skip-on-duplicate, and partial unique snapshot index; real HTTP duplicate persisted exactly one row; VERIFIED LOCALLY. |
| ATTENDANCE-WRITER-SERIALIZATION | Individual duplicate checks and request-order bulk locks allowed concurrent check-ins to race and could deadlock reversed bulk batches; the old session key also treated check-in/check-out as duplicates. | Shared student-row lock in every Attendance/NFC/Bus/correction writer, ascending bulk lock order, `uq_attendance_session_event`, and named-constraint-only `P2002` mapping. Baseline real HTTP `[201,201,409]`; corrected disposable PostgreSQL/AppModule checks `[201,409,409]`, paired checkout, identical/reversed bulk, rollback, and individual-vs-bulk; VERIFIED LOCALLY. |
| ATTENDANCE-SCOPE | Teacher class ownership, record school ownership, and bounded report pagination were not consistently enforced in the attendance boundary. | Real HTTP wrong-teacher, foreign-student/school, and over-limit cases; VERIFIED LOCALLY. |
| ATTENDANCE-TRUTH | `Attendance` and legacy `ClassAttendance` still coexist and cross-model canonical consistency is not proven. | This correction is limited to `Attendance`; retain as OPEN watch item pending a product decision and end-to-end one-event proof. |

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
| UPLOADS-AUTHZ | Missing operation-level authorization and ownership checks allowed policy gaps on metadata/content/lifecycle operations | `uploads-access-policy.service.spec.ts`; `uploads-security.integration.spec.ts` wrong-owner, cross-school, wrong-role, and pagination cases | CLOSED — `ef57b49` |
| UPLOADS-PRIVATE-URL | Static `/uploads/` exposure and raw URL delivery bypassed authorization | `uploads-security.integration.spec.ts` direct legacy URL 404, private public-route denial, and linked public branding 200 | CLOSED — `ef57b49` |
| UPLOADS-PATH-INPUT | User-controlled metadata/path values lacked centralized containment | `local-storage.provider.spec.ts` traversal/absolute-path cases; provider realpath containment | CLOSED — `ef57b49` |
| UPLOADS-PAGING | Pagination bounds and boolean query parsing were incomplete | `query-uploads.dto.spec.ts`; HTTP invalid pagination 400 | CLOSED — `ef57b49` |

Residual watch: cloud storage adapters must implement the new authenticated `read` contract before activation; no cloud adapter is enabled in this change.

### Independent post-implementation review — 2026-11-14, `dev@911bde81`

**Status: P0 Uploads Security task is NOT YET ACCEPTED.** Source review verified that static exposure removal and new access policy exist. However several defects or missing security proofs remain. These rows override prior broad `CLOSED` wording only for the specific sub-invariants below; do not erase earlier implementation/test evidence. No runtime execution was performed by the independent reviewer.

| Severity | Finding based on current source | Required verification / correction |
|---|---|---|
| P0 security | `uploads.service.ts:assertRelatedEntity` verifies only school membership; `uploadFile` permits any actor with `uploads:upload` to mark Avatar/Public for an arbitrary same-school user or Logo/Public for that school without entity-specific publication permission. Migration grants `uploads:upload` to all existing school users. | Enforce actor-to-entity ownership and who can make school branding public at both create and association/change, test parent/teacher/staff misuse against unrelated users and branding. |
| P0 test safety | `test/integration/uploads-security.integration.spec.ts` creates fixtures under configured/default `uploads/documents` and `uploads/schools`, then recursively deletes those entire directories. `test/helpers/test-database.helper.ts` truncates tables without a strict disposable test-DB identity guard. | Use unique OS temp upload root; delete only test-created paths, force exclusive test DB safety check before migrate/TRUNCATE; refuse shared/development/prod target. |
| P1 contract | `uploads.service.ts:getDeliveryUrl` generates `/:id/thumbnail` although controller offers only `/:id/content?thumbnail=true` or `/:id/public?thumbnail=true`. Public thumbnail URL points to original. | Make generated URLs correspond to registered routes; test actual anonymous and authenticated thumbnail byte delivery. |
| P1 contract | `getDeliveryUrl` prepends `/` to `FILE_BASE_URL`, producing malformed `/https://...` absolute-URL configuration. | Test configured absolute and relative base URLs, `API_PREFIX`, frontend resolver and legacy URL conversion. |
| P1 access lifecycle | `assertPublicDelivery` verifies branding category and that related entity exists, but does not verify that public avatar/logo is currently associated as that user's/school's official asset. | Check active entity field/link/revocation policy; test replaced/unlinked public branding and deleted/inactive entity. |
| P1 permission lifecycle | `user.service.ts` provisions only `uploads:upload` for newly created school users. New admin/manager account may not receive permissions seeded for existing accounts by migration. | Exercise new account creation and assignment/role changes; use existing central permission provisioning architecture rather than special-case silent grants. |
| P1 consistency | `deleteFileByUrl` physically deletes before marking DB deleted and suppresses errors; `hardDelete` drops DB row before provider delete without checking its result. | Define retryable durable cleanup and counter/audit semantics; force failed storage delete and failed DB write in tests. |
| P1 upload validation | `FileInterceptor('file')` appears to have no Multer size limit before buffering, and local image compression may emit JPEG bytes while retaining original PNG extension and MIME. | Test oversized multipart stream, image format consistency and thumbnails using real bytes. |
| P1 evidence | Five reported HTTP tests override JWT guard and initialize a narrow Nest test app rather than the full bootstrap; they do not prove actual production authentication chain or static-route absence in deployed HTTP app. | Add full guard chain/bootstrapped HTTP acceptance tests; verify no fallback static hosts and real authorization. |
| P2 UX | Frontend `openAuthenticatedUpload` uses `window.open(...,'noopener,noreferrer')` then can fall back to current-tab object URL; preview behavior needs browser E2E proof. | Verify valid new-tab preview, errors, download and revocation in Chromium, no disruption to school session. |

**Rule:** An old closure mark may mean a previous narrow case passed, not that the entire security invariant is closed. Revise watchlist statuses only with executable regression proof. No assertion of real exploitation or production compromise is made here.

### Corrective verification — 2026-11-14, `dev` after `489132b`, implementation `b94da22`

The independent review findings above were re-checked and corrected. The following evidence uses both focused unit tests and real HTTP requests; the legacy overridden-guard suite remains labeled separately from the real-auth suite.

| Finding | Verified correction | Regression evidence | Status |
|---|---|---|---|
| Entity/publication authorization | `UploadsAccessPolicyService.assertCanAssociate` now requires self ownership or management authority for user avatars, and school management authority for school logos; public delivery checks the authoritative current avatar/logo, active status, tenant, and upload link. | `uploads-access-policy.service.spec.ts` parent/teacher misuse, admin allowance, replacement/unlink, inactive-school revocation; real HTTP public bytes. | CLOSED — `b94da22` |
| Destructive test safety | `TestDatabaseHelper` requires `RUN_DB_INTEGRATION=true`, `ALLOW_DESTRUCTIVE_TEST_DB=true`, local host, port 5432, and exact `smart_school_system_test`; fixtures use unique OS temp roots and cleanup is failure-safe. | `test-database.helper.spec.ts`; both upload integration suites run against the guarded disposable DB. | CLOSED — `b94da22` |
| Delivery URL/thumbnail contract | URL construction preserves absolute bases, normalizes relative bases, honors custom prefixes, and maps thumbnails to `content/public?thumbnail=true`. | service URL tests plus real HTTP byte checks in `uploads-real-auth.integration.spec.ts`. | CLOSED — `b94da22` |
| Permission lifecycle | New users, role changes, and manual permission assignment use one role-derived sync; a migration reconciles existing accounts and removes ordinary management grants. | `user-upload-permissions.service.spec.ts` plus real admin/teacher guard behavior. | CLOSED — `b94da22` |
| Deletion/recovery consistency | Cleanup is marked durably before provider deletion, provider failures are surfaced and recorded, missing objects are retry-safe, and hard-delete removes metadata only after physical cleanup. | `uploads-deletion-reliability.service.spec.ts` provider and final DB failure cases. | CLOSED — `b94da22` |
| Multipart/content validation | Shared interceptor applies a 10 MiB parser limit; PDF/image/doc magic/content checks run before storage; image conversion updates bytes, extension, and MIME together. | real HTTP corrupt/oversized requests; service/provider PNG/JPEG and thumbnail tests. | CLOSED — `b94da22` |
| Real auth/evidence | Full focused test module imports `AuthModule` and exercises actual JWT strategy plus global role/persona/permission/school guards; no guard override is used there. | `uploads-real-auth.integration.spec.ts` 4 tests; legacy overridden suite is reported separately. | CLOSED — `b94da22` |
| Frontend preview/download | Authenticated blob preview/download closes failed tabs, preserves session, revokes object URLs; browser script covers en/ar and localized error behavior. | `scripts/uploads-browser-e2e.mjs`; real local Chrome execution passed with seeded Admin credentials: preview, download, revocation, failure cleanup, and RTL/LTR. | CLOSED — `b94da22` |

Residual watch: the frontend production build is currently blocked by the existing Next 16 Google Fonts/Turbopack resolution/network failure; cloud storage remains disabled until its authenticated `read`/cleanup contract is implemented and tested.

### Seed/runtime permission alignment — 2026-11-14

Fresh production-like Egypt seeds previously recreated users without the upload permission rows that the runtime provisioning service now derives. `seedUploadPermissionsForUsers` was added so disposable and staging-like seed data grants `uploads:upload` to active school users and all upload-management capabilities only to `Admin`/`Manager`, matching the runtime baseline. The dashboard Chrome workflow passed after reseeding.

### Independent review of `dev@2ce1083` — 2026-11-14

**Source review only (not runtime exploitation / not independently executed test claims).** The uploaded-files security corrections are materially improved. The following items prevent treating all authorization/release invariants as fully certified:

| Priority | Issue | Current code evidence | Required proof / remedy |
|---|---|---|---|
| **P0 — separate identity/security task** | `PATCH /users/:id` appears to accept any authenticated caller, without operation-specific `@Auth` authorization/ownership. `UpdateUserDto` allows `roleId`, `schoolId`, `status`, and `avatar`, and `UserService.update` persists roleId/schoolId without checking the requesting actor. | `src/modules/platform/users/users.controller.ts` update endpoint; `dto/update-user.dto.ts`; `services/user.service.ts` | Isolated HTTP negative tests for unauthorized self/other-user role, school, status and avatar mutations, and role escalation; enforce field-scoped privileges in controller AND command policy, plus tenant/resource checks. No release approval until reproduced/remediated. |
| **P0/P1 — uploaded-file permission governance** | `UserService.syncUploadPermissions` deletes **all** upload permission entries for a user and recreates a full role-derived baseline on create, role assignment **and explicit assignPermissions**. New `20261114011000_reconcile_upload_permissions` migration also deletes non-admin custom management grants and force-upserts grants to `true` for management roles. This can override intentional custom grants/denies and make permission administration ineffective. | `src/modules/platform/users/services/user.service.ts`, `prisma/migrations/20261114011000_reconcile_upload_permissions/migration.sql`, `user-upload-permissions.service.spec.ts` (test explicitly expects replacement) | Specify permission precedence, preserve explicit per-user deny and approved exception, avoid destructive migration overwrites, verify role changes and permission assignment/revocation with actual authorization HTTP tests, repair with a safe forward migration if necessary. |
| **P1 — upload cleanup recovery operations** | Pending cleanup state and error tracking exist, but no executable recovery worker or operational replay endpoint was demonstrated; audit explicitly says a future worker can retry. `hardDelete` deletes physical file before the final DB row deletion. | `uploads.service.ts`, `docs/audits/uploads-security-hardening.md` | Prove deterministic retry/reconciliation for interrupted state, storage provider errors and missing files; document how pending records are surfaced and recovered in real operations. |
| **P1 — delivery evidence** | Real-auth HTTP tests exist (4), legacy tests (5), but not full `AppModule`/production bootstrap and no GitHub Actions run at the examined commit. Production frontend build is marked BLOCKED in audit. | `test/integration/uploads-real-auth.integration.spec.ts`, `docs/audits/uploads-security-hardening.md`, repo root workflow inventory | Preserve test classifications, verify deployed runtime routing independently, implement real CI checks and isolate next/font build root cause before claiming releasability. |

**Review outcome:** Core file delivery/security fix is credible in source and reported scoped test runs; broader identity permission policy and release gates are not certified. Maintain separate task scopes and do not hide these issues under previously `CLOSED` upload probes.

### Additional upload-content safety probe — 2026-11-14 (`dev@2ce1083`)

| Priority | Probe | Code observation | Required acceptance |
|---|---|---|---|
| **P0 — corrective verification** | **UPLOADS-ACTIVE-CONTENT** | Corrected on `dev`: category MIME allowlists and media signatures reject unsupported/active content; legacy unsafe records are forced to `application/octet-stream` attachment delivery; private responses send `nosniff`, `private, no-store`, and CSP sandbox headers; frontend previews only server-approved PDF/JPEG/PNG/WebP responses. | Unit and real-auth HTTP evidence covers rejection, legacy delivery headers, authorization, and preserved PDF/image bytes. Chromium active-content execution proof remains an environment-gated check if the live dashboard/API cannot be started; do not mark the browser portion closed without that executable result. |

### Users & identity corrective verification — 2026-11-14

| Finding | Correction | Evidence | Status |
|---|---|---|---|
| Bulk lifecycle revocation | Bulk status and soft-delete use atomic `updateMany` operations that increment `tokenVersion`; active-only auth snapshots and login checks reject inactive/soft-deleted accounts; caches are cleared after bulk mutations. | Full `AppModule` PostgreSQL HTTP suite: stale JWT 401 after bulk inactive/delete, fresh login rejected, restore/reactivation allows a new session, unrelated user remains authorized; 9/9 integration tests. | CLOSED — verified on `dev`, final SHA recorded in delivery report |
| Password route collision | Removed the ambiguous current-password `PATCH /users/:id/password` route; self-service uses `PATCH /users/me/password`, while administrative reset uses `POST /users/:id/reset-password`. | Real HTTP request against full Nest application proves the exact frontend URL succeeds and the dynamic legacy URL is 404. | CLOSED — verified on `dev`, final SHA recorded in delivery report |
| Password ownership/state | Self-service authorization requires actor/target identity and actual active/non-deleted state; admin reset loads the real target role, school, lifecycle state and effective permissions, including inactive/deleted rejection. | Policy tests 14/14 plus real HTTP wrong-current-password, cross-school, equal/higher-role, inactive-target and session-invalidation cases. | CLOSED — verified on `dev`, final SHA recorded in delivery report |

Reusable rule: lifecycle commands that disable or delete accounts must increment `tokenVersion` in the same database transaction, and authentication must re-read active/non-deleted state rather than relying on token-version matching alone. Current-password changes are self-service only; administrative resets must remain a distinct command with real target authorization data.

### Frontend stabilization and password contract — 2026-11-14

| Finding | Correction | Evidence | Status |
|---|---|---|---|
| Production font build dependency | Replaced `next/font/google` runtime build resolution with local OFL Fontsource variable fonts for Inter and Noto Kufi Arabic; retained locale-specific typography and RTL/LTR metadata. | Frontend production build completed with 287/287 routes; localization/navigation gates passed. | VERIFIED LOCALLY; CI workflow added, GitHub execution pending |
| Password confirmation drift | Self-service and force-change services now reject mismatched `confirmPassword`; frontend Server Action carries `mustChangePassword`, the form sends explicit confirmation, and the API client does not silently default it. | Real HTTP identity suite 9/9 plus Chromium `password-browser-e2e.mjs` 8/8 on disposable PostgreSQL fixture, including old-session 401 and new-login 200. | VERIFIED LOCALLY; CI workflow added, GitHub execution pending |

### Upload permission precedence correction — 2026-11-14 (`dev@5ab86f7e`)

| Priority | Probe | Code observation | Required acceptance |
|---|---|---|---|
| **P0 — deliberate decisions** | **UPLOAD-PERMISSION-PRECEDENCE** | Role synchronization previously deleted all upload rows, silently restoring denied capabilities and removing custom grants. The corrective migration adds `isRoleDefault`; role defaults and explicit per-user decisions are persisted separately, explicit decisions override defaults, and assignment invalidates the token version. | Forward migration, permission lifecycle tests, and real-auth HTTP tests must prove account creation, role switching, explicit grant/revoke, stale-token invalidation, and hard-delete denial. |

### Independent review of upload permission migration — 2026-11-14 (`dev@106e10d3`)

**Status: P0 SECURITY — UNSAFE LEGACY PERMISSION CLASSIFICATION (source-proven sequence; requires real migrated-data HTTP verification).** This is a **new** gap in the `20261114012000_upload_permission_precedence` transition, not the previous resolved new-account permission precedence issue.

- Earlier `20261114011000_reconcile_upload_permissions` populated `userPermissions` with automatic role-based uploads management grants for existing Admin/Manager users, but did not store their provenance.
- The newer `20261114012000_upload_permission_precedence` adds `isRoleDefault BOOLEAN NOT NULL DEFAULT false` without a selective backfill, so those auto-granted historical rows are all classified as **explicit user decisions**.
- `UserService.syncUploadPermissions` removes only `isRoleDefault=true` rows on role change; `UserQueryService.getAuthSnapshot` treats the historical `false` rows as explicit grants. Demoting an existing Admin to a normal role may therefore leave `uploads:manage` effective. `UploadsAccessPolicyService.assertCanRead` checks that permission without requiring an Admin role, so same-school private file access may persist after demotion even if list/hard-delete routes have role guards.
- The 5 real-auth tests exercise new test fixtures and a freshly assigned explicit denial, not an **upgraded historical Admin -> Teacher** record with permissions inserted by the earlier migration.

**Required proof/repair:** Rehearse migration upgrade from realistic `11000` state, perform Admin->Teacher demotion under the real HTTP/JWT guard chain, verify old tokens invalidated and fresh tokens cannot read unrelated private student/guardian documents. Define a safe, audited classification strategy for ambiguous old rows (explicit grants vs migration-created defaults) without silently treating all inherited privileges as personal exceptions. Use forward-only repair migration when needed; preserve truly explicit denies and authorized grants with evidence. Add both DB and HTTP regression tests. Block release on a reproduced privilege leak.

**Release evidence gaps still open:** post-change backend/frontend build/typecheck and Chromium active-content proof were not executed in the submitting agent session; source code and previously passing tests do not substitute for them. Next.js/Google Fonts issue should be diagnosed separately rather than assumed to explain every local startup hang.

### Legacy upload permission migration closure — 2026-11-14 (`dev` corrective work)

| Probe | Corrective evidence | Status |
|---|---|---|
| UPLOAD-PERMISSION-PRECEDENCE | `20261114013000_reconcile_legacy_upload_permission_provenance` uses the deterministic key from `20261114011000` to prove role defaults and writes an audit review record for ambiguous historical grants. `20261114014000_enforce_legacy_upload_least_privilege` converts remaining historical grants to role-derived rows and removes elevated defaults from ordinary roles without touching explicit denials. | CLOSED |
| LEGACY-ADMIN-DOWNGRADE | Real PostgreSQL + HTTP suite: migrated-shaped Admin and Manager rows, migration replay twice, stale JWT rejection, fresh Admin/Manager -> Teacher downgrade, unrelated private content, list/content/restore/delete/hard-delete checks, and explicit read reapproval. | CLOSED |
| BUILD-AND-BROWSER-GATES | Backend/frontend typechecks and builds passed; compiled Nest + production Next were exercised in Chromium with safe PDF preview, download fallback for HTML, no dashboard-origin script execution, object URL revocation, authorization-tab cleanup, and en/ar direction checks. | CLOSED |

### Independent migration review — 2026-11-14 (`dev@d439e499`)

**Source-level outcome: RELEASE GATE NOT VERIFIED.** The agent reports 7 passing real-auth HTTP tests, Chromium and fresh builds; independent reviewer did not run these commands. The tested legacy rows do not exercise an existing same-user/same-permission `isRoleDefault=false` **and** `isRoleDefault=true` pair.

| Priority | Finding | Current source evidence | Proof and corrective requirement |
|---|---|---|---|
| **P0 migration deploy risk** | `20261114013000` and `20261114014000` bulk `UPDATE isRoleDefault=true` for formerly explicit upload permission rows. Unique index `unique_user_permission(userId,permissionId,isRoleDefault)` already exists from `20261114012000`. If an explicit/legacy false row and role-default true row coexist for the same user/permission (legal under old schema), migration can fail with duplicate key and block deployments. | The two SQL scripts, schema.prisma, `UserService.syncUploadPermissions` which creates role-default rows while retaining false rows. | Create a **pre-migration** disposable PostgreSQL fixture with paired rows, explicit true and false decisions and different roles; run actual Prisma migration upgrade and verify no constraint error. Reconcile collisions deterministically, preserve explicit false denials, audit affected true grants and ensure least-privilege effective permissions. Never edit already-applied migrations; new forward correction alone may not rescue a failing earlier migration in a pristine upgrade, so plan a safe targeted migration chain repair strategy with explicit release governance. |
| **P1 semantics/data governance** | `20261114014000` reclassifies **all** remaining positive explicit upload grants as role defaults, including potentially legitimate personal grants, not merely ambiguous old records. Historical review log alone does not preserve the grant's effect. | Unconditional positive-grant update, `UserQueryService.getAuthSnapshot` precedence and `UserService.syncUploadPermissions` role downgrade behavior. | State that unproven grants are conservatively revoked/reviewed rather than “preserved”; establish an audited approval mechanism for intentional exceptions; test explicit denied and positively verified grants across role switch/migration. |
| **Evidence qualification** | The reported SQL replay test applies the two migration files to a fully migrated test DB after creating compatible synthetic legacy rows; this is not a full historical migration upgrade of a previous app/database snapshot. | `test/integration/uploads-real-auth.integration.spec.ts` `TestDatabaseHelper.initialize()` then synthetic rows and psql replay | Add real upgrade rehearsal from before migration 12000/13000 with representative records and collisions; document which schema state is covered. |

**Do not falsely mark the whole migration safe based on 7 HTTP assertions or on a replay without colliding rows.** The prior finding about unprotected `PATCH /users/:id` remains an independent P0 identity authorization task.

### Scope calibration — all current database data is seed/test (owner-confirmed 2026-11-14)

The owner confirmed that the **current project's database records are all seed data for testing**, not customer/production records. This updates the **priority and acceptance strategy** for the migration issues raised in the preceding review. Preserve these findings as technical migration-chain checks, but do not treat speculative preservation of unknown historic customers as a current blocker. First prove **fresh disposable DB migration + deterministic seed + security behavior**, and supported local seed-state upgrades where relevant. A collision still matters if it can break the committed migration chain or currently supported seed DB; the difference is that dev seed data can be regenerated *once a specific reset is separately authorized*. No blanket approval to reset/delete the local database was given. Future real-data environments restore full historical-preservation obligations.

**Immediate next separate P0 remains:** verify and secure `PATCH /users/:id` actor, tenant, resource and field-level authorization to prevent unauthorized changes to `roleId`, `schoolId`, `status` and `avatar`; use both Backend and Frontend Skills for any contract/UI impact.

### Users & identity authorization hardening — 2026-11-14

| Finding | Corrective control | Regression evidence | Status |
|---|---|---|---|
| `PATCH /users/:id` accepted privileged fields through a generic DTO and command path | Safe profile DTO allowlist; dedicated status/password/role/permission/lifecycle commands; centralized actor, target-role, tenant and effective-permission policy | `user-identity-authz.integration.spec.ts` real JWT/HTTP/PostgreSQL suite: mass assignment is 400 with no write; self profile is allowed; cross-school and wrong-owner mutations are 403 | CLOSED — `27c527b` |
| Administrative role alone could bypass deliberate management restrictions | `VIEW_USERS`, `CREATE_USERS`, `UPDATE_USERS`, `DELETE_USERS`, and `MANAGE_USERS` role defaults are stored separately from explicit rows; explicit false decisions override defaults and invalidate affected sessions | `user-query.service.spec.ts`, policy tests, and real HTTP explicit `DELETE_USERS` denial with unchanged DB row | CLOSED — `27c527b` |
| Existing test auth-matrix fixtures did not provide the new controller policy dependency | Updated the focused real-endpoint test module with the centralized policy provider; no production bypass or guard weakening | Real endpoint authorization matrix 12/12 plus authorization matrix 6/6 | CLOSED — `27c527b` |

Residual watch: the identity integration suite requires the guarded disposable PostgreSQL database and its test-only cleanup opt-in. No development or production database cleanup is permitted. Frontend password consumers now target `/users/me/password`; no other affected consumer was found.

### Independent identity-security follow-up review — 2026-11-14 (`dev@e0b18ba`)

**Acceptance status: NEEDS CORRECTIONS. Source review, not independently executed HTTP tests.** Positive: unsafe generic update DTO was replaced, new central user-management policy and real-AppModule PostgreSQL tests exist, and explicit permission precedence is preserved. Current tests **do not close** these residual identity invariants:

| Priority | Finding | Code evidence | Required real HTTP/DB acceptance |
|---|---|---|---|
| **P0 session revocation** | Bulk status changes and bulk soft deletion mutate accounts but **do not increment tokenVersion** for affected users. `UserRepository.findForAuth` uses `findUnique({id})` without status/isDeleted filtering, `UserQueryService.getAuthSnapshot` returns those users, and JWT strategy checks tokenVersion only. An already-issued token can therefore remain valid after bulk suspension/deletion (confirm with HTTP). | `user.service.ts:bulkUpdateStatus`/`bulkDelete`; `user.repository.ts:findForAuth`; `jwt.strategy.ts`. | Run login -> bulk suspend/delete -> old JWT -> authenticated API (must 401), fresh login (must reject), role/persona cache invalidation. Ensure all single/bulk state transitions are atomic and session invalidation is consistent; reject inactive/deleted users at auth snapshot/strategy. |
| **P1 functional route collision** | `@Patch(':id/password')` is registered before `@Patch('me/password')` in `UsersController`. If route ordering is preserved, `/users/me/password` is consumed by `:id` and `ParseUUIDPipe` rejects 'me'. Dashboard was changed to call the latter route, but identity HTTP suite does not exercise it. | `users.controller.ts` password routes; dashboard `src/lib/api/users.ts`; `user-identity-authz.integration.spec.ts` test inventory. | Test actual HTTP self-password change using the frontend URL, verify 200, password hash update, old token invalidation, old/new credential behavior; order static before dynamic or otherwise remove ambiguous legacy route. |
| **P1 lifecycle ownership** | `UserService.changePassword` builds `ManagedUserTarget` with `roleName: null`, `status: Active`, `isDeleted: false` regardless of real account. Policy permits managing a non-self target as a password reset, whereas authenticated current-password change should be self-only; higher-authority checks can be evaluated against fabricated null role. | `user.service.ts:changePassword`; `user-management-authorization.service.ts:assertCanChangePassword`. | Make current-password change self-only and protect dedicated admin reset path with real target identity/status. Test different-user ID with valid current password and cross-role/cross-school target; ensure deny/no write. |
| **P1 release evidence** | Agent reports 6/6 identity HTTP, 23/23 matrices and 16/16 unit tests, but final post-edit typecheck/build and frontend lint were not executed to completion; no root Actions workflow/run exists for the delivery SHA. | Agent delivery report; GitHub tree/actions inventory | Re-run bounded typecheck/build/lint on supported environment and report exact status; keep release readiness separate from security defect closure. |

Scope: one focused follow-up on identity account lifecycle, password routing, and concrete negative tests. Do **not** reopen speculative migrations for customer data because current Smart School is pre-launch and seed-only. Existing previous `CLOSED` marks apply to the narrower verified behaviors, not to these uncovered invariants.

### Independent identity follow-up verification — 2026-11-14 (`dev@2e2eaa5`)

**Disposition: scoped identity P0 corrections ACCEPTED at source-review level, based on documented agent execution evidence; independent reviewer did not execute the tests. Full platform release remains NOT VERIFIED.**

- **CLOSED (code and reported HTTP test coverage):** `UserRepository.bulkSoftDelete` and `bulkUpdateStatus` atomically increment per-user `tokenVersion`; `findForAuth` requires `status=Active,isDeleted=false`; `UserQueryService.getAuthSnapshot` rejects inactive/deleted users; `AuthService.login` and refresh paths reject them via status/snapshot checks. `user-identity-authz.integration.spec.ts` tests suspend/delete -> stale JWT 401/fresh login 401 -> restore/reactivate, unrelated user unaffected.
- **CLOSED (code and reported HTTP test coverage):** Only self-service `PATCH /users/me/password` remains, old `PATCH /users/:id/password` removed; distinct `POST /users/:id/reset-password`. `UserManagementAuthorizationService.assertCanChangePassword` requires exact self and Active/not deleted; reset uses actual target attributes. HTTP suite tests password route resolution and token revocation.
- **Reported gates:** Identity 9/9 real HTTP/PostgreSQL, authorization 17/17, focused 43/43, backend build/typecheck and frontend typecheck/targeted lint PASS. These are agent-reported rather than independently executed; production Next 16 Google Fonts/Turbopack build FAIL, full backend lint legacy problems, password Chromium workflow NOT RUN, no root GitHub Actions workflow/run.
- **P2 product contract gap (new source observation):** `ChangePasswordDto` requires `confirmPassword` but does not validate equality with `newPassword`, and `UserService.changePassword` ignores confirmation. Frontend `usersApi.changeMyPassword` silently defaults missing confirmation to new password. Either implement match validation on backend + explicit matching frontend form values, or remove confirmation from the API DTO and enforce it intentionally in frontend only; test mismatched confirmation rejected where required. This is not evidence of account takeover and does not reopen the closed P0 privilege-escalation issue.

**Next engineering focus:** Fix reproducible frontend production build and establish operational CI/release gates; test password screen UX in Chromium as part of frontend workflow acceptance, not as a repeat investigation of core identity P0. Reclassify to production-release ready only with actual green build/CI and relevant browser journey.

### Frontend stabilization & CI verification — 2026-11-14 (`dev@ea6122d`)

**Scope result:** Local agent reported Frontend Next.js build 287/287, frontend typecheck/lint, Backend build/typecheck, 52/52 focused/real HTTP tests and Chromium force-password 8/8 PASS; independent source review found local Fontsource imports and password-confirmation enforcement in both service paths. No independent command rerun was possible. The full Backend lint has 1165 legacy errors / 212 warnings in the agent report; do not relabel as PASS.

**Verified external CI failure:** GitHub Actions run [43631119013](https://github.com/ahmedAbdelal96/school-system-v1/actions/runs/43631119013) for head `ea6122dd5fce9ca4a34e3617166a0be43ee0ed8f` has conclusion **failure**. All 3 jobs (Frontend checks, Backend checks, Backend PostgreSQL integration) ended in ~2 seconds with no executed steps recorded. Exact pre-job failure reason not surfaced by accessible API; inspect the run banner/check annotations or relevant repository Actions settings. Do not attribute this to code/build or a runner/billing policy without direct evidence; do not claim CI green.
 
**Remaining narrow UX gap:** Chromium script tests forced change via `POST /auth/force-change-password`, not the ordinary self-service `PATCH /users/me/password` flow. Axios response interceptor excludes only the forced endpoint from generic 401-refresh; wrong current password on ordinary self-service remains a recovery/logout edge case to verify and fix if reproducible. Keep scope limited; this is not a reason to reopen closed IAM P0 exploit or imaginary customer migration work.

**Disposition:** Frontend build/root font dependency fix **source supported with agent-reported local passes**. Remote CI = **FAILED** (cause to determine). Do not certify entire stabilization task DONE until the actual CI failure is understood and acceptance/ordinary-password flow is verified as appropriate.

### Student lifecycle and placement integrity verification — 2026-11-15

| Probe | Verified correction | Evidence | Status |
|---|---|---|---|
| STUDENT-AUTHZ-TENANT | Student read/write/delete/status/promotion routes now declare operation permissions; mutations and single-student reads require current-school scope; generic profile update rejects academic, lifecycle, school, and account fields. | `student-access-policy.spec.ts` (2/2), `students-authz-http.integration.spec.ts` (2/2), fresh backend typecheck/build. | VERIFIED LOCALLY |
| PLACEMENT-SOURCE-OF-TRUTH | Enrollment, assignment, movement, removal, and promotion use school-scoped `StudentAcademicYears`; promotion creates a target-year row and history instead of overwriting the source-year record. | `student-placement.service.spec.ts` (6/6), `student-placement-concurrency.integration.spec.ts` (2/2) on guarded disposable PostgreSQL. | VERIFIED LOCALLY |
| PLACEMENT-VOLUME | Pending placement listing now has validated `page`, `limit` (max 100), bounded `take`, deterministic ordering, optional search, and response metadata; frontend consumes the paginated contract. | Placement service pagination assertion plus frontend typecheck/build. | VERIFIED LOCALLY |
| LIFECYCLE-STATE-ACCOUNT-SEPARATION | Student soft-delete/restore and bulk delete invalidate linked user sessions in the transaction; status changes are all-or-none; restore requires school scope. | `student-bulk.service.spec.ts` (2/2), `student.service.spec.ts` (1/1), identity real-auth lifecycle suite (9/9). | VERIFIED LOCALLY |

Residual evidence gap: the newly prepared full-AppModule student-specific real-auth suite did not complete within the local Jest diagnostic window and is not counted as passing. Existing full-AppModule identity HTTP evidence and the student real-HTTP authorization module remain distinct; do not merge their claims.

### Student lifecycle P0 corrective verification — 2026-11-16

| Probe | Verified correction | Evidence | Status |
|---|---|---|---|
| PROMOTION-ELIGIBILITY-FAIL-CLOSED | Bulk promotion no longer treats Active + source enrollment as academic eligibility. No approved progression policy exists in the current domain, so ordinary requests fail closed; only an authorized, reasoned `bypassRequirements` override succeeds and is returned as `manual_override`. | `student-bulk-promotion.spec.ts` (4/4), promotion history actor/reason assertions, no fabricated grade/attendance threshold. | VERIFIED LOCALLY — policy remains intentionally blocked |
| PROMOTION-CHRONOLOGY-AND-HISTORY | Target year must be active and later than source by dates; target grade must have a higher configured `displayOrder`; repetition/backward movement and `newStatus` mixing are rejected. `promote` history is now accepted by a forward migration. | `20261116100000_allow_promotion_history_action`, disposable PostgreSQL migration deploy, promotion concurrency proof (1 success/1 rejected; one target row/history; source retained). | VERIFIED LOCALLY |
| CURRENT-PROJECTION-BOUNDARY | `Students` grade/class projection changes only for the active year containing today; historical/future enrollment and placement preserve the projection. | Placement service future-year test; architecture/decision docs; PostgreSQL placement races 3/3. | VERIFIED LOCALLY |
| STATUS-ACCOUNT-SEPARATION | Student operational status is kept separate from User authentication. Current-year enrollment status follows the student status; inactive student enrollment remains Inactive without auto-reactivation; student self-service rejects non-Active profiles while shared parent/staff personas are not session-revoked. Student-only soft deletion still revokes the user token version; shared personas are preserved. | Bulk/placement/self-service focused tests; existing identity HTTP evidence; source policy documentation. | VERIFIED LOCALLY |
| LIFECYCLE-CONCURRENCY | Student rows are locked before state re-read for enrollment, placement, promotion, status, and delete; target classes remain locked; duplicate enrollment/promotion conflicts are handled. | `student-placement-concurrency.integration.spec.ts` 3/3 on `localhost:5432/smart_school_system_test`. | VERIFIED LOCALLY |

### Academic placement and calendar corrective watch — 2026-11-16

| Priority | Finding | Corrective control | Evidence / status |
|---|---|---|---|
| **P1** | Operational student displays could use stale `Students.gradeLevelId/classId` after the active academic year changed, while future/historical enrollments were authoritative. | Central `StudentCurrentPlacementService` resolves the school-timezone date-effective year and reads school/student-owned `StudentAcademicYears`; admin, parent, teacher, and dashboard consumers use the canonical enrollment or equivalent predicate. Missing enrollment is explicit unassigned; no auto-reactivation. | Focused student query/resolver tests, disposable PostgreSQL year-transition proof, backend/frontend checks. **VERIFIED LOCALLY** |
| **P1** | Applied calendar exclusion constraints used half-open ranges while stored dates and application rules are inclusive, allowing shared-endpoint periods. | Forward-only `20261116133000_correct_academic_calendar_inclusive_ranges` refuses existing inclusive conflicts and reinstates `daterange(..., '[]')`; application validation/repository/bulk checks use inclusive predicates and preserve next-day adjacency. | Disposable migration deploy and `academic-calendar-inclusive.integration.spec.ts` 2/2, focused unit tests. **VERIFIED LOCALLY** |

Residual watch: the corrective migration intentionally stops on existing inclusive conflicts rather than rewriting data. Any environment containing such conflicts needs an explicitly reviewed data correction before deployment; no development database reset is part of this task.

### Student billing integration and financial integrity verification — 2026-11-16

| Probe | Corrective control | Evidence/status |
|---|---|---|
| BILLING-PLACEMENT-SOURCE | Invoice generation and sibling preview resolve `StudentAcademicYears` for the selected fee-structure year; mutable student grade/class fields are not used to choose the billing cohort. | Real AppModule HTTP + disposable PostgreSQL integration generated a historical-year invoice with deliberately divergent projection fields. **VERIFIED LOCALLY** |
| BILLING-SCOPE-TENANT | Fee structures validate non-deleted school/year/grade/class ownership, scope shape, and class-grade consistency; foreign students and scope references fail closed before writes. | Real HTTP negative cases in `finance-student-billing.integration.spec.ts`; backend unit/build checks. **VERIFIED LOCALLY** |
| BILLING-IDEMPOTENCY-RACE | Generation keys are deterministic per school/structure/year/student/term and transaction rechecks structure/placement. Unique conflicts are counted from persisted keys only. | Real HTTP retry persisted exactly one invoice (`generated=0`, `existing=1`). **VERIFIED LOCALLY** |
| PAYMENT-PLAN-COHORT | Existing class → grade → school precedence consumes canonical selected-year placement and is resolved inside the billing transaction. | Payment-plan unit suite plus real billing path. **VERIFIED LOCALLY** |
| SIBLING-PREVIEW-GROSS | Preview requires a real active fee structure and selected-year cohort; the fabricated `10000` amount fallback is removed. | Real HTTP preview returned the structure amount (`125.5`); Finance frontend selection guard and Arabic/English labels updated. **VERIFIED LOCALLY** |
| STUDENT-CACHE-INVALIDATION | Student read keys carry bounded school version tokens; affected mutations rotate exact tokens and bulk invalidation is no longer a no-op or cross-module reset. | Cache regression plus full backend unit suite. **VERIFIED LOCALLY** |

No Prisma schema or applied migration changed for this correction; existing invoices, payments, installments, adjustments, reversals, and ledger records remain compatible. Remaining finance readiness risk is the separately tracked chart-of-accounts/FullAccounting configuration, not a billing cohort or tenant-integrity failure.

### Student billing concurrency and eligibility corrective verification — 2026-11-16

| Priority | Finding | Corrective control | Evidence / status |
|---|---|---|---|
| **P1** | A rolled-back bulk generation could leave outer `generated` counters populated and return apparent success after only part of an overlapping request existed. | Expected generation keys are reconciled after every attempt; `P2002` causes bounded whole-transaction retry, counters reset per attempt, and incomplete recovery returns `409 Conflict`. Existing rows are checked for school/student/year/term/structure/gross compatibility. | Real PostgreSQL/AppModule HTTP proof: identical, partial overlap, reversed overlap, disjoint batches, completed retry, and incompatible existing amount; exact persisted invoice sets verified. **VERIFIED LOCALLY** |
| **P1** | Sibling preview filtered only `Students.status = Active` while billing accepted non-terminal students with operational selected-year enrollment. | Shared `StudentCurrentPlacementService.billingEligibleStudentWhere()` predicate is used by billing and preview. It preserves existing `Active`/`Inactive`/`Suspended` finance behavior and excludes terminal/deleted records; sibling ranking remains Active-only per approved ADR. | Real HTTP status matrix, different academic year rejection, sibling preview/generation amount and adjustment parity, unit policy assertion. **VERIFIED LOCALLY** |

Remaining product decision: whether future billing should narrow the explicitly documented non-terminal population to Active-only. No new restrictive policy was invented in this corrective task; current preview and generation are consistent until Finance/Product approves that change.

### Billing financial identity and retry compatibility — 2026-11-16

| Probe | Corrective control | Evidence/status |
|---|---|---|
| BILLING-FINANCIAL-IDENTITY | `FeeInvoices.financialIdentitySnapshot` immutably records sibling intent/result, currency, payment option/schedule, explicit dates, and installment rows; generation key remains the one-obligation key. | Forward migration `20261116170000_add_fee_invoice_financial_identity_snapshot`; Prisma validation/generation and disposable PostgreSQL migration path. **VERIFIED LOCALLY** |
| BILLING-INCOMPATIBLE-RETRY | Existing rows are accepted only when the requested financial meaning matches. Sibling-intent changes, payment-option/schedule changes, changed currency/dates/gross amount, missing snapshots, and inconsistent evidence return `409 Conflict`; historical payments and legitimate non-sibling adjustments do not alter identity. | Real AppModule HTTP `finance-student-billing.integration.spec.ts` 5/5, including sibling policy change, payment allocation, credit adjustment, and installment schedule mutation. **VERIFIED LOCALLY** |
| BILLING-FRONTEND-CONTRACT | The generation response shape is unchanged, so no frontend API or workflow modification was required; affected finance consumers were inspected. | Existing `{ generated, existing, structureId }` response and frontend finance API/types remain compatible. **VERIFIED LOCALLY** |

Residual watch: invoices created before this migration have no financial identity evidence and are intentionally fail-closed for generation retries until an explicit, audited compatibility decision exists. This avoids guessing historical sibling/payment intent.
