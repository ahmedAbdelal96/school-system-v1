# Users & Identity Authorization Hardening Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close the user-management authorization boundary so self-service, school administration, and platform identity operations are explicitly authorized, tenant-safe, field-allowlisted, and session-consistent.

**Architecture:** Keep the existing NestJS guards, TenantAuthorizationService, UserService, UserQueryService, and Prisma model as the sources of truth. Add one reusable user-management policy service for actor/target/role/school decisions, split general profile updates from privileged commands through DTOs and service signatures, and preserve existing upload permission precedence and token-version invalidation.

**Tech Stack:** NestJS 11, class-validator, Prisma 6/PostgreSQL, JWT guards, Jest/SuperTest, Next.js 16/React 19/TypeScript.

**Spec:** User-provided P0 Users & Identity Authorization Hardening assignment in the current conversation.

## Global Constraints

- Work only on `dev` and push only to `origin/dev`; never modify `main`.
- Preserve local work and never reset, force-push, or run destructive commands against the development/production database.
- Use isolated disposable PostgreSQL fixtures and real JWT/HTTP guard execution for authorization proof.
- Keep explicit permission-denial precedence and do not introduce a second RBAC system.
- Reject unsupported privileged fields instead of silently ignoring them.
- Preserve existing user-management and frontend API contracts unless a contract change is required by the security boundary.

## Review Focus

- Generic `PATCH /users/:id` mass assignment must reject `roleId`, `schoolId`, `status`, `avatar`, and password fields while allowing safe profile fields.
- School administrators must not cross tenant boundaries or assign platform roles/permissions; tests must assert no database mutation.
- Explicit upload denials must survive role changes and permission replacement; stale JWTs must be rejected.
- Company operators must not rely on a school user’s body/query to override target scope; target school and conflicting context must fail closed.
- Password/status/role/permission mutations must invalidate affected sessions and keep counters/cache/state consistent.

### Task 1: Reproduce and characterize the current vulnerability

**Files:**
- Create: `nestjs-school-api-v1/test/integration/user-identity-authz.integration.spec.ts`
- Modify: none for the baseline reproduction

**Interfaces:**
- Consumes the existing `AppModule`, `TestDatabaseHelper`, login endpoint, and `PATCH /api/v1/users/:id`.
- Produces a recorded real-HTTP baseline showing the authenticated ordinary actor can currently mutate a protected field.

- [ ] Write a real PostgreSQL/SuperTest baseline case where a school teacher logs in and sends `PATCH /users/:target` with `roleId`, `schoolId`, and `status`; assert the current vulnerable response and persisted mutation.
- [ ] Run only this baseline case with the disposable test database and record the observed status/database result.
- [ ] Convert the baseline fixture into the final security regression suite before production changes are written.

### Task 2: Introduce the reusable user-management policy and safe DTO boundaries

**Files:**
- Create: `nestjs-school-api-v1/src/modules/platform/users/services/user-management-authorization.service.ts`
- Create: `nestjs-school-api-v1/src/modules/platform/users/dto/update-user-profile.dto.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/dto/update-user.dto.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/users.module.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/users.controller.ts`
- Test: `nestjs-school-api-v1/src/modules/platform/users/services/user-management-authorization.service.spec.ts`

**Interfaces:**
- `UserManagementAuthorizationService.assertCanManageTarget(actor, targetUserId, operation)` loads the target and enforces actor role, target role, effective school, and lifecycle state.
- `assertCanAssignRole(actor, targetUserId, roleId)` validates delegated role authority and target scope.
- `assertCanAssignPermissions(actor, targetUserId, permissionIds)` validates delegated permission authority and target scope.
- `UpdateUserProfileDto` contains only `fullName`, `nameAr`, `email`, and `phone`.

- [ ] Write unit tests for same-user profile access, same-school admin access, wrong-school target, protected higher-authority target, platform role assignment, and unsupported-field DTO rejection.
- [ ] Run the unit tests and observe failures for the missing policy/DTO behavior.
- [ ] Implement the policy using centralized role authority and explicit company-operator handling; do not scatter role-name exceptions through controllers/services.
- [ ] Register the policy service and replace `UpdateUserDto` inheritance from `CreateUserDto` with the safe allowlist.
- [ ] Add explicit `@Auth` metadata to general update and all privileged user routes; pass the full actor context to the service layer.
- [ ] Run policy/unit tests and existing user service tests.

### Task 3: Secure user command services and lifecycle operations

**Files:**
- Modify: `nestjs-school-api-v1/src/modules/platform/users/services/user.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/services/user-validation.service.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/repositories/user.repository.ts`
- Modify: `nestjs-school-api-v1/src/modules/platform/users/users.controller.ts`
- Modify: relevant user/auth tests

**Interfaces:**
- `UserService.update(userId, data, actor)` accepts only safe profile fields and authorizes the actor before transaction.
- Dedicated role, permission, status, password-change, reset, delete, restore, bulk, and avatar commands receive actor context and invoke the shared policy.

- [ ] Add failing service/HTTP tests for self role/school/status/avatar escalation, cross-school updates, Admin-to-platform role assignment, sensitive permission self-grant, higher-authority target protection, password ownership, and rejected no-write behavior.
- [ ] Run the focused tests and confirm they fail against the current implementation.
- [ ] Implement actor-aware authorization before validation/mutation, target-school relation checks, delegated role/permission limits, and transaction-safe token-version invalidation.
- [ ] Ensure status changes, role changes, permission changes, password resets, delete/restore, and bulk operations invalidate affected sessions and preserve counters/cache behavior.
- [ ] Reconcile upload defaults only through the existing precedence model; explicit grants/denials remain untouched.
- [ ] Run focused unit tests and the HTTP integration suite.

### Task 4: Verify frontend consumers and update only affected contracts

**Files:**
- Inspect: `school-dashboard/src/lib/api/users.ts`, `school-dashboard/src/types/users.ts`, `school-dashboard/src/features/users/**`
- Modify only if required by the secured backend contract.

**Interfaces:**
- Existing profile edit callers send only safe profile fields.
- Administrative role/permission/password/status flows use dedicated endpoints and surface 401/403/409 without bypassing backend authorization.

- [ ] Add or update frontend contract tests/types only where backend signatures changed.
- [ ] Run frontend typecheck, lint, i18n, Arabic text, navigation, production build, and relevant browser workflow checks.

### Task 5: Real HTTP/PostgreSQL security matrix and documentation

**Files:**
- Modify: `nestjs-school-api-v1/test/integration/user-identity-authz.integration.spec.ts`
- Modify: `.agents/skills/school-backend-architect/references/risk-watchlist.md`
- Modify: `docs/security/authorization-test-matrix.md`
- Modify: relevant audit/plan progress documentation

**Interfaces:**
- Tests use isolated schools/users/roles/permissions and real login/JWT/guard paths.
- Documentation records verified behavior, not assumptions.

- [ ] Cover privilege escalation, cross-school mutations, field-level allowlists, role/permission precedence, stale JWT, deactivation, password reset, rollback/no-write, and authorized workflows.
- [ ] Run fresh migrate/seed compatibility checks on the disposable database and the full relevant integration suites.
- [ ] Update the risk watchlist and authorization matrix with root cause, fix, exact tests, and residual risks.

### Task 6: Final verification and Git delivery

- [ ] Run Prisma validate/generate/status, backend typecheck/build/lint, focused and relevant integration tests, and affected frontend gates.
- [ ] Run `git diff --check`, inspect source/secrets/runtime data, confirm clean tree and `main` unchanged.
- [ ] Commit on `dev`, push only to `origin/dev`, and verify remote SHA matches local HEAD.
- [ ] Deliver an Arabic evidence report with starting/final SHA, findings, matrix, tests, warnings, blockers, and verdict.

