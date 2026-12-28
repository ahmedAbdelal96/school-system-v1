# Authentication, authorization, tenant isolation and child privacy

Administrative portal access must fail closed against a backend-verified current session; never rely on a browser role cookie or an unsigned token payload as authorization. Company-wide administration requires a verified company-level actor, not merely an elevated role string on a school-scoped account. School record identifiers named `id` do not automatically establish ownership: school-scoped actors must be restricted to their own school in list, detail and statistics queries. Verify real HTTP denial across two schools and test stale or forged browser identity separately.

## Verified code patterns (inspect current checkout)
- `src/modules/platform/auth/auth.module.ts` registers **global** JwtAuthGuard, RoleGuard, PersonaGuard, PermissionGuard, SchoolScopeGuard through APP_GUARD.
- `src/modules/platform/auth/decorators/auth.decorator.ts` provides `@Auth({roles,personas,permissions,schoolScoped})`. `@Public()` may skip JWT without bypassing other class-level guard metadata. Test complete HTTP guard execution.
- `src/common/tenant/tenant-authorization.service.ts` resolves effective school; school user cannot choose another school. Company operator must supply one valid explicit target when school scope requires it.
- `src/database/prisma/prisma.service.ts` uses Prisma extensions for some school-owned models while excluding several shared/platform models. There is **no proven database RLS**. Raw SQL, nested relations and worker paths demand explicit review.
- Read `docs/security/tenant-and-authorization.md` and `docs/security/authorization-test-matrix.md`, then verify in current code.

## Mandatory authorization matrix
For every endpoint, websocket action, worker job or file download document:
1. Caller/session active, token version current, authentication appropriate or deliberately public.
2. **Allowed actor/persona/permission** for the operation (an authenticated parent is not an admin; same-school accountant is not automatically allowed to alter student health records).
3. **Trusted school scope** from session or validated platform operator, not body/query schoolId.
4. **Record ownership**: parent-child, teacher-class/subject, student-self, driver-trip, cashier session, staff own records. Nested related IDs must be proven same-school.
5. **Field visibility:** minimum fields per role, especially medical, guardian, bank, child ID and location details.

Do NOT accept generic class @Auth as proof that every method is appropriately authorized. Inspect each method. A valid JWT with no explicit roles/permissions may still access an unintended operation if underlying guards return true when metadata empty.

## Fail closed
- Cross-school resource: no entity existence leakage; use safe 404 where policy specifies.
- Wrong role/owner: 403/404 consistent with resource policy; always no state mutation or side effect.
- Missing effective school, contradictory nested schoolId, stale/revoked identity: reject.
- Superadmin/ITSupport global exceptions must be explicit, audited, and minimized. Admin/Manager do not automatically bypass permission checks.
- Private file GET must authorize access even if file ID/URL known. Avoid public static serving of private attachments.

## Security test matrix
Anonymous; authenticated wrong role; same-school wrong parent-child; teacher wrong class; driver wrong trip; other-school ID; nested foreign-school resource; operator without/multiple school targets; revoked/deleted user; mixed-school bulk payload; paginated aggregate; websocket room spoofing; private direct URL; malicious upload; raw SQL without tenant condition; queue job cross-tenant payload. Assert no writes, email, event or leak on rejected paths.

Do not log secrets, JWTs, verification codes, national IDs, medical notes, guardian personal details or payment instrument data. Redact structured logs, exception payloads and tracing. Use OWASP-aligned least privilege, CSRF/cookie reviews for shared auth boundaries, rate limiting and secure upload policy.

## Identity mutation and permission precedence

- For any user/account update API, enforce a **specific actor/resource/field authorization matrix** before mutation. A generic global JWT guard is NOT permission to change roles, school membership, status, password, avatar or other account attributes; administrators must also be scoped to permitted schools and target roles. Service-level commands used by multiple controllers must not silently accept untrusted fields.
- Restrict self-service profile edits to explicitly allowed fields. Role/school reassignment requires privileged dedicated operations, checks of target organization and role scope, audit, session invalidation and relevant dependent permission/tenant provisioning.
- Treat permissions as policy decisions, not simply a role-name projection. Define precedence for role defaults versus explicit individual grants/denials; role-sync must NOT silently erase a deliberate authorization decision. Migration and seed updates must preserve or deliberately migrate custom exceptions with measured pre/post evidence, and tests must verify a denied capability stays denied after role changes or unrelated permission operations.
- Negative HTTP acceptance must cover ordinary school users attempting self/other role escalation, status/school changes, cross-school resources, restricted field edits, revoked grants and permission recomputation.

## Account state and password-route invariants

- Authentication must reject **inactive, suspended, locked, and soft-deleted accounts** according to the canonical account lifecycle, independently of token-version matching. Single and bulk disable/delete must consistently invalidate outstanding sessions in the **same transaction**, plus affected cached identity state.
- Self-service change-password requires `actor.sub === target.id`, correct current password and real live target state; the dedicated admin reset-password workflow handles other accounts with explicit target-role/school checks. Never fabricate a target role/status for an authorization decision.
- Static self-service paths such as `/users/me/password` must be tested against dynamic `/:id/password` routes in the actual NestJS router. Place unambiguous static routes first or remove conflicting patterns; API clients and a live HTTP test must agree.
