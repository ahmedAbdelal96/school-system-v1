# Mobile Backend Gap Verification

## Audit scope

This is a read-only parity audit for the mobile requirements supplied in the Backend Gap Verification brief. The backend source, Prisma schema, controllers, DTOs, services, authorization decorators, and existing tests were treated as the source of truth. No production code, DTO, migration, or database data was changed.

The API is served under the configured global prefix (currently `api/v1` in development), and Swagger is generated at `/api/docs` when enabled.

## Executive summary

The backend has a strong base for the existing school, student, parent, staff, academic, transport, wallet, NFC, and finance journeys. The requested new OTP, complaints, partner settlement, and staff-request APIs are not available as mobile-ready contracts.

Readiness is best understood by capability rather than by endpoint count:

| Result | Count | Meaning |
| --- | ---: | --- |
| READY | 14 | Existing routes and business logic cover the requested capability sufficiently for integration, subject to the mobile client using the current contract. |
| PARTIALLY READY | 8 | Related logic or persistence exists, but the requested route, audience contract, validation, or workflow is incomplete. |
| MISSING | 6 | No active controller/service contract was found. |
| NEEDS PRODUCT DECISION | 3 | The technical gap cannot be closed safely without deciding ownership, actors, or workflow semantics. |

These counts are grouped capabilities, not a claim that every desired mobile screen is already complete.

## Capability matrix

| Feature | Mobile requirement | Status | Verified backend state |
| --- | --- | --- | --- |
| Password authentication | Login and sessions | READY | `POST /auth/login`, refresh, logout, revoke-all, active sessions. |
| Verify OTP | `POST /auth/verify-otp` | PARTIALLY READY | TOTP utility and 2FA DTOs/guard exist, but no equivalent verify-OTP mobile endpoint exists. Current authentication is password + JWT/refresh token. |
| Sensitive-action OTP | `POST /security/sensitive-actions/otp-reset` | PARTIALLY READY | Security overview, failed-login, locked-user, and unlock routes exist. No sensitive-action OTP reset flow was found. |
| Complaints categories | `GET /complaints/categories` | MISSING | `ComplaintBox` exists in Prisma, but no active complaints controller/service/routes were found. |
| Submit complaint | `POST /complaints` | MISSING | No active write contract or DTO found. |
| Complaint review | Admin queue/status workflow | MISSING | Schema has pending/resolved/rejected fields, but no review API or service was found. |
| Partner dashboard | `GET /partners/dashboard` | MISSING | `Partners` and `PartnerOffers` models exist without active partner controllers/services. |
| Partner offers | Offers, discount validation, NFC use | PARTIALLY READY | Offer and redemption persistence exists; no active offer CRUD, redemption command, or partner-facing read contract was found. NFC/device infrastructure exists separately. |
| Settlements | `GET /partners/settlements` | MISSING | No settlement model, service, controller, or ledger contract was found. |
| Staff request queue | `GET /teachers/requests` | PARTIALLY READY | Teacher CRUD, class roster, subjects, notes, and notifications exist. No teacher request queue endpoint was found. `Leaves` exists only as a schema model. |
| Staff approval | `POST /teachers/approvals` | MISSING | Grade and announcement approvals exist, but no teacher-request approval workflow exists. |
| Student grades | Student grades/history | READY | Grades routes include student reads, aggregation, transcript, and teacher workflows with school authorization. |
| Student attendance | Attendance/history | READY | Attendance and attendance-report routes exist; parent child attendance routes are also available. |
| Student events | Events/calendar/RSVP | READY | Events include calendar, detail, RSVP, attendees, comments, reactions, and lifecycle routes. |
| Student activities | Activities and attendance | READY | Activities include registrations, attendance, feedback, and student-specific reads. |
| Student tracking | Transport/bus status | PARTIALLY READY | Transport has bus attendance, student bus history, active trips, and location sync. Parent-facing bus attendance exists, but a dedicated mobile live-tracking contract is not clearly separated. |
| Student wallet | Balance, transactions, top-up | READY | Wallet, wallet transactions, funding intents, Paymob webhook, student and parent finance routes exist. Currency is server-resolved and responses expose `amount` plus `currency`. |
| Parent multiple children | Children overview | READY | `GET /parents/dashboard/children-overview` and child-scoped routes validate parent-child links and school scope. |
| Parent child data | Child academic/attendance/finance/medical | PARTIALLY READY | Grades, attendance, finance, bus attendance, and medical child routes exist. A single mobile aggregate contract is not provided for all areas. |
| Parent requests | Requests/absence submission | PARTIALLY READY | `absence_requests` persistence exists and is queried by student statistics, but no parent request controller or submission/review API was found. |
| Parent medical | Medical records | READY | Medical routes include `my-children/:childId/records` and summary with parent-child authorization. |
| Staff classes/students | Class rosters and assignments | READY | Teacher class roster, teacher subjects, timetable, students, materials, and attendance routes exist with role/school checks. |
| Staff content/exams | Materials and exams | READY | Subject materials, homework, exams, grades, and teacher-specific routes exist. |
| Staff activities | Activity operations | READY | Activity management and teacher/student activity routes exist. |
| Admin dashboard | School overview | READY | Dashboard, school setup, academic, student, staff, reports, and security routes exist. |
| Admin finance | Fees, ledger, wallet | READY | Fees/finance, ledger, wallet funding, reports, and day-close routes exist. Currency context is backend-owned. |
| Admin NFC | Cards/devices/usage | READY | NFC tags, device ingestion, card history, usage, and attendance integration exist. |

## Detailed findings

### Authentication and OTP

The authoritative login flow is password-based JWT authentication with refresh tokens. The active controller exposes:

- `POST /auth/login`
- `POST /auth/refresh`
- `POST /auth/logout`
- `POST /auth/revoke-all`
- `POST /auth/force-change-password`
- `GET /auth/me`
- `POST /auth/switch-persona`
- session management routes.

The repository contains a TOTP implementation in `src/common/utils/security/two-factor.util.ts` and 2FA DTOs, but the active `AuthController` does not expose the requested `verify-otp` contract. This is partial capability, not mobile readiness. A product decision is still needed on whether mobile OTP means SMS/email one-time codes or authenticator-app TOTP.

The security controller is an administrative security-monitoring surface. It does not protect a wallet or other sensitive command with an OTP challenge. The requested sensitive-action flow therefore remains partial.

### Complaints

The Prisma model `ComplaintBox` stores school, student, type, subject, description, anonymous flag, attachment URL, status, and response fields. However, no active `complaints` module, controller, DTO, service, permission contract, category endpoint, or admin review endpoint was found. The database model must not be treated as a ready API.

### Partners and settlements

`Partners`, `PartnerOffers`, and `OfferRedemptions` exist in the Prisma schema. They contain offer validity, discount fields, redemption counters, and partner status. No active controllers or services were found for partner dashboard, offer management, redemption, discount validation, or settlement reporting. NFC/device functionality is real but is not a partner-offer validation workflow.

There is also no settlement model or accounting boundary. Settlement requirements therefore need product decisions around who is paid, the source event, commission ownership, reversal handling, and the ledger accounts before implementation.

### Staff workflows

Teacher management is available through `/teachers`, including school lookup, class roster, and user/teacher queries. The backend also has teacher subjects, notes, timetables, materials, grades, exams, activities, and notifications.

The Prisma schema contains `Leaves` and `absence_requests`, but no active request submission queue or teacher approval controller was found. Existing approval workflows belong to grades and announcements and cannot be reused as a teacher-request API without defining request types, approvers, status transitions, and notifications.

## Existing mobile domains

### Student

The following can be consumed by a mobile client using existing contracts:

- academic grades, aggregations, transcripts;
- attendance and reports;
- events, calendar, RSVP, and interactions;
- activities, registration, attendance, and feedback;
- transport/bus attendance and history;
- wallet balance, transactions, funding intents, and payment status.

The main integration caution is that some surfaces are role/audience-specific rather than exposed through one mobile aggregate endpoint.

### Parent

Parent access is materially implemented and tenant-aware. `ParentValidationService` validates the linked child and school before child-scoped data is returned. Existing routes cover children overview, grades, attendance, bus attendance, finance, medical data, and wallet/payment-intent flows.

Requests/absence submission is not mobile-ready despite persistence existing. A single combined child profile contract is also absent; the app must call the relevant domain endpoints or a future mobile aggregation endpoint.

### Staff

Teacher access covers class rosters, students, subjects, materials, exams, grades, activities, notes, attendance, and timetables. Missing staff request and approval workflows are the principal parity gap in the supplied scope.

### Admin

Admin capabilities are broad: dashboard, students, teachers, academic setup, finance, reports, NFC/devices, transport, activities, medical records, and security monitoring. These are mostly admin-oriented contracts and should not automatically be exposed to mobile staff or parents without audience-specific authorization review.

## Contract and security observations

1. Tenant scope is consistently represented in the current parent, student, wallet, finance, placement, medical, transport, and teacher flows through `@Auth`, `@CurrentSchool`, `SchoolScopeGuard`, and service-level school checks.
2. The mobile client must use audience-specific routes for parent child access; it must not rely on a client-provided `schoolId` or student relationship without server validation.
3. Finance responses follow the established currency rule: use `amount` with `currency`; do not introduce `amountEgp`, `amountSar`, or another currency-specific field. The authoritative source is `SchoolSettings.currency`.
4. Existing entities commonly provide localization pairs such as `name`/`nameAr` and `title`/`titleAr`. Mobile adapters should select the locale, not ask the server for a different business field per currency or language.
5. Some existing endpoints return arrays or domain-specific envelopes rather than one standardized mobile envelope. The mobile integration should document adapters per endpoint instead of assuming a universal `{ data, meta }` shape.
6. Swagger is available, but the requested nonexistent endpoints cannot be approved merely because related Prisma models or old documentation exist.

## Recommended implementation order

### Priority 1 — Security and existing-domain adapters

- Decide SMS/email OTP versus TOTP and define the authoritative mobile authentication flow.
- Define sensitive-action challenge semantics for wallet and privileged operations.
- Publish mobile contract examples for existing parent, student, wallet, finance, medical, activities, events, and transport routes.
- Add contract/integration coverage for audience, tenant, locale, and currency behavior before adding new domains.

### Priority 2 — Small workflow gaps

- Define and implement absence/parent requests and staff request queues only after actor and approval rules are agreed.
- Define a mobile child overview aggregation only if multiple round trips are unacceptable; otherwise reuse existing endpoints.
- Define the student tracking product contract (history versus live location) before adding an endpoint.

### Priority 3 — New business domains

- Complaints categories, submission, attachments, review, and status workflow.
- Partner offer reads, discount validation, NFC redemption, and partner dashboard.
- Settlement accounting, reconciliation, commission, reversals, and reporting.

## Product decisions required

1. Is mobile OTP SMS/email verification, authenticator-app TOTP, or both? What actions require step-up authentication?
2. Who may submit complaints, and is an anonymous complaint linked to a student internally while hiding identity from reviewers?
3. Are partners school-scoped, company-scoped, or external? Who owns offers and settlement approval?
4. Is “tracking” a live bus map, last-known bus status, or only historical bus attendance?
5. What staff requests are in scope (leave, absence, transfer, content approval), and who approves each type?

## Evidence inspected

- `src/modules/platform/auth/auth.controller.ts`
- `src/modules/platform/auth/auth.service.ts`
- `src/modules/platform/security/security.controller.ts`
- `src/common/utils/security/two-factor.util.ts`
- `src/modules/people/parents/parent-dashboard.controller.ts`
- `src/modules/people/students/students.controller.ts`
- `src/modules/people/students/placement/student-placement.controller.ts`
- `src/modules/people/teachers/teachers.controller.ts`
- `src/modules/academics/grades/grades.controller.ts`
- `src/modules/academics/attendance/attendance.controller.ts`
- `src/modules/engagement/activities/activities.controller.ts`
- `src/modules/engagement/announcements-events/controllers/event.controller.ts`
- `src/modules/operations/wallet/wallet.controller.ts`
- `src/modules/operations/wallet-funding/wallet-funding.controller.ts`
- `src/modules/operations/medicalRecords/medical-records.controller.ts`
- `src/modules/operations/transport/transport.controller.ts`
- `prisma/schema.prisma` models `ComplaintBox`, `Partners`, `PartnerOffers`, `OfferRedemptions`, `Leaves`, and `absence_requests`.

No production behavior, schema, migration, DTO, controller, or database record was modified in this phase.
