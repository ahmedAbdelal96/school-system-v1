# Mobile Backend Requirements — Current Status

**Audit date:** 2026-09-20  
**Backend source of truth:** `nestjs-school-api-v1`, branch `main`, HEAD `7ce5c0d22c807182d5f7e7e2093390eb1309e13e`  
**Status:** current-state audit; missing features are not implemented by this document.

This file replaces the original August 11 request letter. It preserves every original request, identifies the canonical current route where one exists, and records whether the current implementation is suitable for mobile use.

## How to read the matrix

- `Implemented`: the requested capability exists with a usable current contract and the inspected auth/tenant boundary is appropriate.
- `Implemented with different endpoint/contract`: the old route should not be created; the current canonical API is the route to integrate.
- `Partially implemented`: some capability exists, but role scope, response shape, workflow, pagination, or tests are incomplete.
- `Missing`: no current backend capability was found.
- `Legacy / no longer applicable`: the old requirement should be retired.
- `Needs product decision`: the code cannot safely choose the mobile behavior.

All paths below are relative to `/api/v1`.

## Original requested API matrix

| Old requested API | Current status | Canonical current API | Mobile action | Remaining backend gap |
|---|---|---|---|---|
| `POST /auth/verify-otp` | **Missing** | `POST /auth/login`, `POST /auth/refresh`; TOTP utility/guard exists but no phone OTP verification controller | Do not call the old route; choose the approved auth flow | Phone OTP challenge, verification response, retry/lockout, device binding, and tests are absent |
| `POST /security/sensitive-actions/otp-reset` | **Missing** | No replacement endpoint found | Do not invent a client-side workaround | Sensitive-action OTP issuance/verification and audit policy are absent |
| `GET /complaints/categories` | **Implemented** | `GET /complaints/categories` | Use current endpoint and permission contract | Requires `complaints:create`, school context; global and school categories are returned |
| `POST /complaints` | **Implemented with different endpoint/contract** | `POST /complaints` | Use current DTO and response; do not expect the old minimal response | Current DTO supports related student and attachment IDs; status starts `SUBMITTED`; response is the complaint detail |
| `GET /partners/dashboard` | **Implemented with different endpoint/contract** | `GET /partners/me`, `/partners/me/dashboard`, `/partners/me/offers` | Use the authenticated Partner self routes; do not send a Partner ID | NFC analytics remains separate and settlement payment is fail-closed |
| `GET /partners/settlements?limit=10&page=1` | **Implemented with different endpoint/contract** | `GET /partners/me/settlements`, `/partners/me/settlements/:id` | Use only the authenticated Partner self contract | Payment remains fail-closed pending Finance Ledger mapping |
| `GET /teachers/requests` | **Missing** | No current replacement found | Do not create a duplicate client route | Staff request/leave domain is absent |
| `POST /teachers/approvals` | **Missing** | No current replacement found | Do not create a duplicate client route | Approval queue, state machine, permission, and audit model are absent |

## Current requirement matrix

| Domain | Requirement | Old requested API | Current canonical API | Status | Backend gap | Mobile action |
|---|---|---|---|---|---|---|
| Auth | Password login | N/A | `POST /auth/login` | Implemented | Response is token/context based, not cookie/mobile OTP based | Integrate current contract |
| Auth | Refresh/session lifecycle | N/A | `POST /auth/refresh`, `/auth/logout`, `/auth/sessions` | Implemented with different endpoint/contract | Refresh token is not rotated; document storage and expiry | Integrate only after security review |
| Auth | Phone OTP login/verification | `/auth/verify-otp` | None | Missing | No challenge or verification API | Block dependent mobile flows |
| Security | Sensitive-action OTP | `/security/sensitive-actions/otp-reset` | None | Missing | No action challenge/verify workflow | Block wallet-limit or similar sensitive mobile actions |
| Complaints | Categories | `/complaints/categories` | `GET /complaints/categories` | Implemented | Permission provisioning must be verified | Use current route |
| Complaints | Create complaint | `/complaints` | `POST /complaints` | Implemented with different endpoint/contract | Parent child-link and attachment ownership are server-validated; response differs | Use current DTO |
| Complaints | Owner list/details | N/A | `GET /complaints/my`, `GET /complaints/my/:id` | Implemented | Paginated list is `{ data, meta }` | Implement current envelope |
| Complaints | Management workflow | N/A | `GET /complaints`, `GET /complaints/:id`, `PATCH /complaints/:id/status`, responses, internal notes | Implemented | Management permissions and tenant tests required for deployment | Use current management APIs only for authorized staff |
| Partner | Operator partner lifecycle | `/partners/*` implied | `/partners`, `/partners/:id/*` | Implemented with different endpoint/contract | It is school-operator management, not Partner mobile auth | Reuse for admin dashboard |
| Partner | Offers/discounts | `/partners/dashboard` implied | `/partners/:id/offers`, `/partner-offers/:id/*`, `POST .../redemptions/validate` | Partially implemented | No partner-self identity or NFC partner scan workflow | Do not treat as Partner portal yet |
| Partner | Settlement history | `/partners/settlements` | `/partner-settlements`, `/partner-settlements/:id` | Partially implemented | No partner-self filter; list lacks old pagination shape | Use only with school operator permission |
| Partner | Settlement payment | Not specified in old route | `POST /partner-settlements/:id/pay` | Partially implemented | Explicit 409 until Finance Ledger mapping and atomic posting contract exist | Keep UI fail-closed |
| Staff | Class roster | N/A | `GET /teachers/me/classes/:classId/students`, class/subject routes | Implemented | Mobile-specific roster envelope not documented | Integrate current route |
| Staff | Attendance operation | N/A | `/attendance/check-in`, `/check-out`, `/bulk/check-in` | Implemented | Offline/sync semantics require separate contract | Integrate with operation permissions |
| Staff | Grades/exams | N/A | `/grades/teacher/me/*`, `/exams/teacher/me/*` | Implemented | Approval/lock state must be represented | Integrate current workflow |
| Staff | Homework/materials | N/A | `/homework/teacher/me/*`, `/subject-materials/teacher/my-materials` | Implemented | Materials response/pagination requires client documentation | Integrate selected routes |
| Staff | Leave/request queue | `/teachers/requests` | None | Missing | No domain found | Block feature |
| Staff | Approvals | `/teachers/approvals` | None | Missing | No domain found | Block feature |
| Student | Profile | N/A | `GET /students/me` | Implemented | Authenticated Student linkage and school scope are server-derived | Use the self contract; do not use arbitrary IDs |
| Student | Grades | N/A | `GET /students/me/grades`, `/students/me/performance` | Implemented with focused unit coverage | Full three-account integration matrix is still required | Use academic-year filters only when enrolled |
| Student | Attendance | N/A | `GET /students/me/attendance` | Implemented with focused unit coverage | Runtime and cross-school smoke proof is still required | Use bounded date ranges |
| Student | Exams/performance | N/A | `GET /students/me/exams`, `/students/me/performance` | Implemented | Full response/authorization integration proof is still required | Use the new self envelope |
| Student | Calendar/events | `/events`, `/academic-calendar` implied | `/events`, `/events/upcoming`, `/events/calendar` | Implemented with different endpoint/contract | Response differs from old assumptions | Use current event contract |
| Student | Homework | N/A | `GET /students/me/homework`, `POST /students/me/homework/:homeworkId/submit`, `GET /students/me/homework/submissions/:submissionId` | Implemented | Homework has no academic-year snapshot; enrollment class is used and documented; M3.2 ownership proof passed | Do not use generic student-ID routes |
| Student | Learning materials | N/A | `GET /students/me/materials` | Implemented | Visibility is filtered through enrolled class subjects; runtime proof remains | Do not use broad school materials |
| Student | Activities | `/activities` implied | `GET /students/me/activities` | Implemented | Exposes own registrations; unrestricted activity catalogue is intentionally excluded | Use self registrations |
| Student | Wallet/finance | N/A | `/students/me/finance/*`, `/students/me/finance/payment-intents`, `/students/me/wallet` | Implemented | Payment-intent owner, foreign-resource, foreign-invoice, compatibility-route, and idempotency proof passed; provider confirmation remains a separate mutation concern | Keep Student finance separate from parent wallet funding |
| Student | Complaints/notifications | `/complaints` implied | `/students/me/complaints`, `/students/me/notifications` | Implemented | Complaint permissions and full recipient matrix remain to be verified | Use owner-scoped routes |
| Parent | Multi-child/child switch | `/parents/:id/students` implied | `/parents/dashboard/children-overview`, `/parents/dashboard/children/:studentId/*` | Implemented | Every child route depends on relationship and school checks | Use dashboard routes |
| Parent | Grades/attendance | N/A | `/parents/dashboard/children/:studentId/grades*`, `/attendance*` | Implemented | Mobile envelope and pagination need documentation | Integrate current route |
| Parent | Early leave/absence | N/A | None | Missing | No request workflow found | Block feature |
| Parent | Medical | `/medical` implied | `/medical/my-children/:childId/records`, `/summary` | Implemented | Cross-child integration coverage should be expanded | Integrate current routes |
| Parent | Wallet top-up | `/wallet/:id/top-up-intents` implied | `/wallet/top-up-intents`, `/create-payment` | Implemented with different endpoint/contract | Provider response and intent state are required | Integrate current flow |
| Parent | Finance | N/A | `/parents/dashboard/children-overview/finance`, child finance routes and payment intents | Implemented | Finance mode/currency and mutation contracts must be documented | Use current finance APIs |
| Parent | Transport | N/A | `/parents/dashboard/children/:studentId/bus-attendance`, admin `/transport/*` | Partially implemented | Parent route/assignment view absent | Do not use admin transport APIs as parent APIs |
| Parent | Notifications | N/A | `/notifications`, unread/read routes | Implemented with different endpoint/contract | Recipient filtering needs integration verification | Integrate current contract |
| Admin | Dashboard/reports | N/A | `/dashboard/summary`, `*-reports` modules | Implemented | Many report-specific envelopes | Select mobile summaries explicitly |
| Admin | Students/admission/placement | N/A | `/students`, `/student-admissions`, `/student-placements` | Implemented | These are intentionally separate canonical workflows | Reuse, do not duplicate |
| Admin | Finance/ledger/wallet | N/A | `/fees-finance`, `/finance-reports`, `/ledger`, `/wallet-funding/admin` | Implemented with different endpoint/contract | Full accounting is not enabled by default; missing ledger data is fail-closed/visible | Respect finance mode |
| Admin | Complaints | `/complaints` | `/complaints` management endpoints | Implemented | Permission catalog and school scoping must remain enabled | Integrate current routes |
| Admin | Partners | `/partners/*` | Partner Management routes | Partially implemented | No partner mobile role; settlement payment blocked | Use operator routes only |
| Admin | Approvals | `/teachers/approvals` | None | Missing | No staff approval domain | Block feature |
| Partner | Partner login | N/A | Existing `POST /auth/login` with `Partner` role/persona | Implemented | Phone OTP is not part of this phase | Use the existing auth/session contract |
| Partner | Self dashboard | `/partners/dashboard` | `GET /partners/me`, `/partners/me/dashboard` | Implemented | No NFC analytics adapter | Use server-resolved Partner identity |
| Partner | Self offers/validation | N/A | `/partners/me/offers`, `/partners/me/redemptions/validate`, `/partners/me/redemptions` | Implemented | NFC scan binding remains separate | Use the shared Partner Management service |
| Partner | Self settlement history | `/partners/settlements` | `/partners/me/settlements`, `/partners/me/settlements/:id` | Implemented | Payment is intentionally fail-closed | Use own-scope pagination |
| Partner | Payment/analytics | N/A | No Partner payment route; dashboard metrics are available | Partially implemented | Finance Ledger mapping and NFC analytics remain | Do not expose payment until Finance approval |

## Old routes that must not be recreated

- `/auth/verify-otp`: do not add a compatibility route until the phone OTP product contract is approved. TOTP utilities are not an equivalent replacement.
- `/security/sensitive-actions/otp-reset`: do not create an unaudited shortcut around the existing security model.
- `/partners/dashboard` and `/partners/settlements`: old aliases are not created. Use the authenticated `/partners/me/*` contract and do not expose management data as partner-self data.
- `/teachers/requests` and `/teachers/approvals`: no current domain exists; adding only aliases would create an incomplete parallel workflow.
- Generic student IDs must not be treated as self-service APIs without server-side student/parent relationship authorization.

## Canonical contracts and response-shape notes

- Auth login returns `status`, `message`, `user` context, `accessToken`, and `refreshToken`. Refresh returns `status`, `message`, and `data` containing tokens and expiry.
- Complaints lists return `{ data, meta: { total, page, limit, totalPages } }`; complaint creation returns a detail record with `SUBMITTED` status and history/related data.
- Parent dashboard endpoints return domain-specific objects and arrays; they are not the generic `/grades` or `/attendance` management envelopes.
- Finance and wallet APIs use payment intents and server-side currency/ledger rules; they are not the old direct “wallet top-up” response.
- Partner management settlement lists currently return the operator-facing service shape and do not provide the old `{ items, totalCount }` partner portal contract.

## Phase M3 canonical Student self-service contract — 2026-09-21

Use the new `/students/me` namespace for Student mobile self-service. The server derives the student from the authenticated session and school context; the mobile client must not send or switch `studentId` for these routes.

Canonical areas: profile/context, attendance, grades/performance, exams, homework, materials, activities/events, finance/payment intents, wallet read, notifications, and owner-scoped complaints. New list responses are `{ data, meta }`; single responses are `{ data }`. Academic year, grade, and class context comes from `StudentAcademicYears`.

The existing Student readiness percentage remains unchanged because it covers the broader inventory. The required Student A/Student B/School B integration matrix now also has isolated runtime evidence for payment-intent ownership/idempotency and homework-submission ownership/duplicate protection. OTP is still deferred. Medical, transport, library, and NFC/tracking are not Student-self capabilities in this phase.

## Auth, tenant, and quality readiness

Current evidence includes `@Auth` role/permission decorators, `requireSchoolAccess` on many school-scoped routes, parent-child relationship validation in dashboard services, and authorization/tenant integration suites. The audit also found uneven route conventions and no dedicated mobile contract suite.

Coverage inspected includes auth service/guard specs, tenant and authorization integration suites, complaints tests, academic lifecycle, admission, placement, finance, wallet, NFC, medical, transport, reports, partner concurrency, Partner self-service PostgreSQL proof, and critical journey tests. No focused tests were found for phone OTP, sensitive-action OTP, staff request/approval, or mobile response compatibility.

## Recommended backend work order

1. Approve the canonical mobile authentication contract, including whether phone OTP is required.
2. Add OTP only as a complete challenge/verify/lockout/device/audit workflow if product confirms it.
3. Implement parent absence/early-leave and staff request/approval as shared workflow domains with tenant and relationship tests.
4. Complete the mobile client integration against the implemented Partner persona and `/partners/me/*` contract; add NFC binding only as a separate approved adapter.
5. Complete Partner settlement Finance Ledger mapping and atomic payment/reversal before exposing `PAID`.
6. Add mobile contract tests for response envelopes, pagination, role permissions, and cross-school rejection.
7. Harden student self-service academic routes and publish their canonical mobile DTOs.

## Final audit status

- **Overall backend mobile readiness:** **77.0% by the stated scoring method**
- **Student:** **58.3%**
- **Parent:** **79.2%**
- **Staff:** **77.8%**
- **Admin:** **87.5%**
- **Partner:** **90.0%**
- **Most important blockers:** OTP, staff approvals/requests, Partner settlement payment, NFC partner scan binding, and student self-service authorization/contract consistency.
