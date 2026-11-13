# Authentication, authorization, tenant isolation and child privacy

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
