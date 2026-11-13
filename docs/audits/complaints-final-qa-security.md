# Complaints Final QA and Security Verification

Date: 2026-08-25

## Scope

Verified the Complaints backend routes, tenant and permission guards, parent-child association, status workflow, history, attachments, user/management response shaping, and the Arabic/English frontend complaint screens. No new business workflow was introduced.

## Confirmed controls

- Every complaint read and command is school scoped and permission guarded.
- User reads are restricted to the authenticated creator; management reads require explicit complaint permissions.
- Parent users can associate a complaint only with a linked child in the same school. The child selector is convenience only; the backend is authoritative.
- User responses exclude internal notes. Management responses include internal notes only in the management context.
- Status transitions, rejection reasons, resolution responses, history rows, attachment ownership, audit logging, and outbox publication are enforced by the backend service.
- Client error states do not expose raw permission identifiers or backend implementation messages.

## Development verification setup

The development database was verified as `localhost/smart_school_system` with `NODE_ENV=development` before any database command. The normal Egypt seed now creates the Complaints contract: six permissions, seven global categories, and complaint permission grants for seeded school administrators/managers and support roles. A development-only seed run completed successfully after applying the additive migration `20260825120000_fix_guardian_trigger_id_mapping`; that migration corrects a legacy guardian trigger reference from the physical `id` column to the mapped `_id` column and does not change Complaints business behavior.

The successful seed reported 3 schools, 2,278 users, 914 students, and 1,406 fee invoices. Read-only verification confirmed six complaint permissions, seven categories, and six complaint permissions on sampled seeded administrator/manager/support accounts.

## Results

- Complaints focused unit tests: 6 passed.
- Backend unit suite: 61 suites / 326 tests passed.
- Backend Prisma validate, Prisma generate, TypeScript check, and production build: passed.
- Frontend TypeScript check: passed after correcting the `useMe` response access and upload category contract.
- Frontend lint: 0 errors; 27 pre-existing warnings remain outside this QA scope.
- Frontend i18n and navigation checks: passed.
- Frontend production build: passed (`next build`; 263 static pages generated).

## Global category visibility fix

The confirmed blocker was the global Prisma tenant extension adding
`schoolId = currentSchool` after the Complaints service had requested
`schoolId = currentSchool OR schoolId IS NULL`. The seven seeded global
categories were therefore excluded.

The fix is limited to the two ComplaintCategory lookup paths. They now use
explicit parameterized SQL with:

```sql
"schoolId" = CAST(:currentSchool AS uuid) OR "schoolId" IS NULL
```

The global tenant extension, `TenantAuthorizationService`, and
`SchoolScopeGuard` were not changed. The client cannot provide a school ID;
the controller continues to obtain the effective school from the server-side
tenant context. The create validation uses the same predicate, so a category
from another school remains rejected.

## Browser E2E closure verification

Environment checks passed before mutation: `NODE_ENV=development`, host
`localhost`, database `smart_school_system`. Separate seeded accounts were
used: a school administrator with create/view-own permissions as the owner and
a school manager with management/respond/internal-note permissions. Passwords
are intentionally not recorded.

The first real browser submission exposed a confirmed defect: the category
validation query compared the UUID column to an uncast text parameter and
returned HTTP 400 (`uuid = text`). The smallest fix was to cast the category
parameter to UUID in the existing ComplaintCategory validation query. No
business rule, auth, tenant, or permissions code was changed.

After the fix, the complete browser lifecycle passed:

- Fresh login succeeded and the dashboard remained authenticated after page
  navigation/refresh.
- Categories loaded with HTTP 200 and the Arabic form displayed all seven
  seeded global categories.
- The owner created `E2E Complaints Closure Verification`; the complaint was
  persisted as `SUBMITTED`, appeared in My Complaints, and its details showed
  category, subject, description, date, and timeline.
- The management user saw the complaint, changed `SUBMITTED` to
  `UNDER_REVIEW`, and the history recorded the transition.
- A public response was added and appeared to the owner.
- An internal note was added and visible to management only; the owner-facing
  details response did not contain the internal note.
- A user from another school received the supported inaccessible/unauthorized
  result and did not see the complaint details.
- No complaint-related browser errors remained after the targeted fix. The
  earlier failed submission and unrelated development notification/socket
  diagnostics were not treated as successful lifecycle results.

Evidence captured from the running application:

- `C:\Users\Abdelal\.codex\complaints-e2e-create-form.png`
- `C:\Users\Abdelal\.codex\complaints-e2e-owner-list.png`
- `C:\Users\Abdelal\.codex\complaints-e2e-owner-public-no-internal.png`
- `C:\Users\Abdelal\.codex\complaints-e2e-management-list.png`
- `C:\Users\Abdelal\.codex\complaints-e2e-management-details.png`

The exact E2E complaint was cleaned up after evidence capture. Development
identity was rechecked immediately before cleanup; the complaint subject
matched exactly, and deletion verified the complaint was absent. Its four
history rows, one public response, and one internal note were removed through
the complaint's cascade. No seeded categories, permissions, or unrelated
records were modified.

The supported route remains `/admin/complaints`. The previously observed
`/ar/parent/complaints` URL is not in the current route tree and remains
unsupported; no unrelated route was added in this closure phase. Parent-child
authorization was already covered by the existing focused service regression
test; this run used administrator accounts and therefore did not create parent
test data.

## Final status

The complete Complaints browser lifecycle, permission checks, tenant
isolation, public/internal visibility rules, evidence capture, cleanup, and
automated verification passed. **CLOSED**.
