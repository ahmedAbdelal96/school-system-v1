# Mobile Backend Readiness — Current Re-Audit

**Audit date:** 2026-09-20  
**Backend:** `nestjs-school-api-v1` at `main`, HEAD `7ce5c0d22c807182d5f7e7e2093390eb1309e13e`  
**Scope:** backend source, controllers, DTOs, services, Prisma schema/migrations, existing unit/integration test inventory, and the two mobile requirement documents.

This document replaces the obsolete August percentage claims. It is an evidence-based capability audit, not a claim that every existing endpoint is ready for a production mobile client.

## Phase M3 student self-service addendum — 2026-09-21

The canonical Student mobile surface is now implemented under `/students/me`. It resolves the authenticated Student from `JWT.sub + effective school` and rejects missing or ambiguous linkage. New list responses use `{ data, meta }`; single responses use `{ data }`.

Implemented contract areas: profile, academic context, attendance, grades, performance, exams, homework, materials, activities, events, finance, payment intents, wallet read, notifications/read state, and owner-scoped complaints. Existing Finance and Complaints services remain the business source of truth.

The Student score remains unchanged because the score covers the broader mobile inventory, not only the M3 gates. M3.2 now has isolated runtime proof for payment-intent and homework-submission ownership and closes those specific gaps. OTP remains deferred. Medical, transport location/assignment, library, and NFC/tracking remain excluded because their current authorization is not confirmed for Student self-service.

M3.1/M3.2 evidence (2026-09-21): Student A/B in one school and Student C in another authenticated through the real login flow. Self identity, academic reads, finance reads, wallet read, notifications, complaint ownership, payment-intent ownership/idempotency, and homework-submission ownership were verified. Same-school foreign payment access returned `403`; cross-school payment and homework access returned `404`; foreign invoice tampering and duplicate homework submission were rejected. The score is unchanged because OTP and other non-Student-self capabilities remain outside the closed M3 gates.

## Classification and scoring

Each role score uses the explicit requirement inventory in this document:

- `Implemented` = 1 point
- `Implemented with different endpoint/contract` = 1 point when the current API is a safe, usable replacement
- `Partially implemented` = 0.5 point
- `Missing` = 0 points
- `Legacy / no longer applicable` and `Needs product decision` are excluded from the denominator

The score is `earned points / included requirements`. Endpoint existence alone is not enough: auth, school/relationship scope, DTO/response stability, usable filtering, real data, and relevant test evidence are considered.

## Current readiness summary

| Role | Inventory | Earned points | Current readiness |
|---|---:|---:|---:|
| Student | 12 | 7.0 | **58.3%** |
| Parent | 12 | 9.5 | **79.2%** |
| Staff | 9 | 7.0 | **77.8%** |
| Admin | 12 | 10.5 | **87.5%** |
| Partner | 5 | 4.5 | **90.0%** |
| **Overall** | **50** | **38.5** | **77.0%** |

The overall number is a planning measure. The critical blockers below prevent calling the mobile backend production-ready even where the numerical score is high.

## Student role

| Requirement | Status | Current evidence / canonical API | Main gap |
|---|---|---|---|
| Login and authenticated profile | Implemented | `POST /auth/login`, `GET /auth/me`, `GET /users/me/profile` | Mobile OTP flow is separate and missing |
| Academic year, grade, and class context | Partially implemented | `GET /academic-years/current`, `GET /student-placements/students/:studentId`, parent overview services | No single student-self mobile context contract |
| Grades | Partially implemented | `GET /grades/student/:studentId`, aggregation, transcript | Current controller allowlist is admin/manager; no student-self route |
| Attendance | Partially implemented | `GET /attendance/student/:studentId/current`, `GET /attendance` | Student history/mobile contract and self-scope are not clearly exposed |
| Performance | Partially implemented | `GET /exams-reports/students/:studentId/*`, academic reports | Report endpoints are primarily administrative and need mobile role/shape verification |
| Exams/tests | Partially implemented | `GET /exams/upcoming/student/:studentId`, exam result routes | Mobile self authorization and stable response contract need verification |
| Calendar/events | Implemented with different endpoint/contract | `GET /events`, `/events/upcoming`, `/events/calendar`, plus `academic-calendar` | Response is current event contract, not the old document shape |
| Homework | Partially implemented | `/homework/student/:studentId`, `/homework/upcoming/:studentId`, `/homework/overdue/:studentId` | Student role is not allowed by the inspected controller for several reads; submit decorator/implementation needs correction or product decision |
| Learning materials | Partially implemented | `/subject-materials`, `/subject-materials/class/:classId`, download endpoint | Controller uses broad authentication and class context rather than an explicit student-self contract |
| Activities | Implemented with different endpoint/contract | `/activities/student/:studentId/registrations`, `/activities/student/:studentId/attendance` | Student mobile relationship/scope must be proven in integration coverage |
| Wallet and payment | Partially implemented | `POST /students/finance/payment-intents`, `GET /students/me/finance/*` | Student wallet operations are not the same as parent wallet funding; gateway and self-scope need mobile integration coverage |
| Complaints, notifications, and support | Partially implemented | `/complaints/my`, `/complaints/categories`, `/notifications` | Complaint permission assignment and student-specific visibility need mobile role verification |

### Student conclusion

Academic data exists in the backend, but much of it is admin-, teacher-, or parent-oriented. The old statement that grades, attendance, and wallet are “fully supported” for the Student mobile role is not proven by the current route allowlists.

## Parent role

| Requirement | Status | Current evidence / canonical API | Main gap |
|---|---|---|---|
| Multiple children | Implemented | `GET /parents/dashboard/children-overview`, `GET /parents/:parentId/students` | Requires authenticated parent context |
| Child switching and relationship security | Implemented | `/parents/dashboard/children/:studentId/*`; services call `validateParentHasChild` with `schoolId` | Integration matrix should cover every child-scoped endpoint |
| Grades and academic summaries | Implemented | `/parents/dashboard/children/:studentId/grades`, `grades/summary`, `grades/ranking` | Mobile should consume the documented response, not generic grade APIs |
| Attendance and bus attendance | Implemented | `/parents/dashboard/children/:studentId/attendance`, `monthly`, `bus-attendance` | Pagination and date range contract should be documented for mobile |
| Academic reports | Partially implemented | Grade summaries/ranking and child overview | No dedicated parent report/download contract was found |
| Early leave/absence requests | Missing | No request/leave/absence controller or service found | New workflow required after product definition |
| Medical/clinic | Implemented | `/medical/my-children/:childId/records`, `/summary` | Parent-specific tests should cover cross-child rejection |
| Wallet top-up | Implemented with different endpoint/contract | `/wallet/top-up-intents`, `/wallet/top-up-intents/:id/create-payment`; parent finance payment intents | Paymob/payment provider response is not the old direct wallet response |
| Finance | Implemented | `/parents/dashboard/children-overview/finance` and child finance routes | Payment mutation and ledger mode are separate contracts and need mobile documentation |
| Notifications | Implemented with different endpoint/contract | `/notifications`, `/notifications/unread-count`, read/mark-all-read | Verify parent recipient filtering in integration tests |
| Transport | Partially implemented | Parent bus attendance plus admin transport routes | No parent route for current route/assignment details |
| Complaints/support | Partially implemented | `/complaints/categories`, `/complaints`, `/complaints/my` | Permission provisioning for Parent and child-link behavior must be verified in deployment data |

### Parent conclusion

Parent is the strongest mobile persona. Multi-child, relationship checks, academics, attendance, health, finance, and wallet funding have dedicated server paths. Leave/absence requests remain a real missing business workflow, and generic notification/finance contracts need mobile-specific integration evidence.

## Staff role

| Requirement | Status | Current evidence / canonical API | Main gap |
|---|---|---|---|
| Classes and assigned students | Implemented | `/teachers/me/classes/:classId/students`, `/classes`, teacher subject/class routes | Mobile payload should be narrowed to assigned classes |
| Student profiles | Implemented with different endpoint/contract | `/students/:id`, parent/student query services | Teacher access is broad in places; cross-school integration evidence is required |
| Attendance operations | Implemented | `/attendance/check-in`, `check-out`, `bulk/check-in` | Operational sync/offline behavior is separate from the old requirement |
| Grades and exams | Implemented | Teacher grade routes and `/exams/teacher/me/*` | Approval and lock workflow must be represented in mobile UX |
| Homework and materials | Implemented | `/homework/teacher/me/*`, `/subject-materials/teacher/my-materials` | Materials controller contract is broad and needs client-facing API documentation |
| Activities | Implemented | `/activities` and activity attendance routes | Teacher permission and assignment scope need end-to-end coverage |
| Notifications | Implemented with different endpoint/contract | `/notifications` and messaging | Mobile notification preference/device contract was not found |
| Leave/staff requests | Missing | No `/teachers/requests`; no request/leave module found | Required workflow and data model are absent |
| Approvals | Missing | No `/teachers/approvals`; no staff approval queue found | Required workflow and permission model are absent |

### Staff conclusion

Daily academic operations are substantially present. The old claim of 100% is incorrect because staff requests and approvals are not present, and mobile-specific notification/device contracts are not proven.

## Admin role

| Requirement | Status | Current evidence / canonical API | Main gap |
|---|---|---|---|
| Dashboard and analytics | Implemented | `/dashboard/summary`, attendance/exams/homework/finance/engagement/medical/transport report controllers | Responses are report-specific and mostly not paginated mobile summaries |
| Students and admission | Implemented | `/student-admissions`, `/students`, `/student-placements` | Admission, enrollment, and placement are separate workflows by design |
| Staff | Implemented | `/teachers`, `/users`, role/permission APIs | Broad administrative surface needs mobile-specific pagination |
| Attendance | Implemented | `/attendance`, `/attendance-reports` | Large report surface requires mobile query contract selection |
| Exams and grades | Implemented | `/exams`, `/grades`, `/exams-reports` | Approval/lock workflow must be respected |
| Activities and events | Implemented | `/activities`, `/events`, announcements | Mobile read contract differs from management endpoints |
| Finance and billing | Implemented with different endpoint/contract | `/fees-finance`, `/finance-reports`, `/ledger`, `/wallet-funding/admin` | Finance mode, currency, and ledger readiness are explicit boundaries |
| NFC and device operations | Implemented | `/nfc/tags`, `/nfc/scans`, `/devices` | Mobile scanning role is not the same as admin device management |
| Complaints | Implemented | `/complaints` management, status, public response, internal notes | Requires complaint permissions and current category visibility rules |
| Partners | Partially implemented | Operator `/partners*` routes plus authenticated `/partners/me/*` self routes | NFC binding and settlement payment are intentionally blocked |
| Reports | Implemented | Multiple `*-reports` controllers plus academic operations reports | No single mobile report aggregation contract |
| Staff approvals | Missing | No request/approval domain | Must not be recreated as a duplicate teacher API |

### Admin conclusion

Admin backend coverage is broad and current, but the mobile client should consume selected canonical APIs rather than the management surface wholesale. Partner payments and staff approvals are blockers for corresponding mobile workflows.

## Partner role

| Requirement | Status | Current evidence / canonical API | Main gap |
|---|---|---|---|
| Partner authentication | Implemented | Existing `POST /auth/login` with `Partner` role/persona and explicit account link | Phone OTP is not part of this phase |
| Partner profile/dashboard | Implemented | `GET /partners/me`, `/partners/me/dashboard` | NFC analytics remains separate |
| Offers and discount validation | Implemented | `/partners/me/offers`, `/partners/me/redemptions/validate`, `/partners/me/redemptions` | NFC scan binding remains separate |
| NFC scan validation | Partially implemented | `/nfc/*` and redemption validation are separate domains | No partner scan endpoint that binds NFC, offer, partner, and actor safely |
| Settlement history and payment | Partially implemented | `/partners/me/settlements`, `/partners/me/settlements/:id`; operator payment remains separate | Payment is fail-closed pending Ledger mapping |

### Partner conclusion

The Partner Management domain now includes an authenticated Partner self-service contract. It is still separate from the operator workspace; NFC scan binding and Finance payment remain intentionally incomplete.

## Critical blockers

1. Mobile OTP verification and sensitive-action OTP endpoints are absent. Existing TOTP utility/guard code is not the requested phone OTP workflow.
2. Staff leave/request and approval workflows are absent.
3. Partner NFC scan binding and mobile-specific integration remain absent.
4. Partner settlement payment is intentionally blocked until Finance Ledger account mapping, journal semantics, idempotency, concurrency, and reversal rules are approved and implemented.
5. Student self-service academic endpoints are inconsistent: several current routes allow only Admin/Manager or expose a raw student ID without a dedicated self-scope contract.
6. Mobile integration/tenant coverage is much thinner than unit coverage for several domains.

## Technical debt and safety risks

- Old requirement routes should not be restored only for mobile compatibility; use canonical modules and document adapters only when a real consumer needs them.
- Some controllers use role checks while others use permissions; mobile role provisioning must be tested against the actual permission catalog.
- Some read endpoints return arrays, some return `{ data, meta }`, and some return `{ success, data }`. A mobile API contract must record these shapes explicitly.
- Generic management routes can be broader than a mobile self-service contract. Student and partner self-scope should not rely on client filtering.
- `subject-materials` has a broad controller authentication boundary and requires service-level visibility verification before treating it as a student mobile API.
- Existing access tokens are stateless until expiry; refresh/session revocation is implemented with token versioning, but the mobile auth contract does not provide OTP reset.

## Current test evidence

The backend has meaningful unit and integration assets, including:

- auth service and authorization guard specs;
- tenant authorization and cross-role integration suites;
- complaints service tests covering global/school categories, parent-child restriction, ownership, and status validation;
- student admission, placement, academic lifecycle, finance, wallet, NFC, transport, medical, and report unit suites;
- integration suites for authz matrices, partner concurrency, placement concurrency, wallet concurrency, and critical journeys.

However, no dedicated mobile contract suite was found. Missing or weak evidence remains for:

- phone OTP and sensitive-action OTP;
- parent leave/absence requests;
- staff request/approval workflows;
- partner mobile UI and NFC self-scan binding;
- student self-service grades/attendance/homework authorization;
- mobile response-shape and pagination compatibility.

## Recommended implementation order

1. Define the mobile authentication decision: email/password plus refresh only, or a real phone OTP product flow. Then implement one canonical contract with lockout, retry, device, and session rules.
2. Implement staff request/approval and parent absence/early-leave workflows together with tenant, relationship, and audit tests.
3. Integrate the mobile client with the implemented Partner persona and `/partners/me/*` contract; add NFC binding only as a separate approved adapter.
4. Resolve Finance Ledger mapping for Partner settlements before enabling payment. Keep the current fail-closed response until atomic posting and reversal are proven.
5. Add a mobile contract/integration matrix for each supported persona, including response envelopes, pagination, permissions, and cross-school rejection.
6. Harden student self-service routes and explicitly bind them to the authenticated student or parent relationship.
