# Student Self-Service API

## Purpose

The mobile Student persona now has a dedicated read/self-action surface. It is separate from management, teacher, and parent routes and never accepts a client-supplied `studentId` for identity.

## Canonical routes

All routes require an authenticated Student with a school context:

| Area | Routes |
|---|---|
| Profile/context | `GET /students/me`, `GET /students/me/academic-context` |
| Attendance | `GET /students/me/attendance` |
| Grades/performance | `GET /students/me/grades`, `GET /students/me/performance` |
| Exams | `GET /students/me/exams` |
| Homework/materials | `GET /students/me/homework`, `POST /students/me/homework/:homeworkId/submit`, `GET /students/me/homework/submissions/:submissionId`, `GET /students/me/materials` |
| Activities/events | `GET /students/me/activities`, `GET /students/me/events` |
| Finance | `GET /students/me/finance`, `/finance/invoices`, `/finance/payments`, `/finance/ledger` |
| Payment intents | `POST/GET /students/me/finance/payment-intents`, `POST .../:id/confirm` |
| Wallet | `GET /students/me/wallet` |
| Notifications | `GET /students/me/notifications`, `PUT .../:id/read`, `PUT .../read-all` |
| Complaints | `GET /students/me/complaints`, `GET .../:id`, `POST /students/me/complaints` |

## Product boundaries

Finance HTTP ownership is intentionally separated from Finance business ownership:
`StudentSelfController` owns the authenticated `/students/me/finance/*` contract, while
`FeesFinanceService` and the Finance modules own billing, payment-intent, currency, and
ledger rules. The former legacy payment-intent paths remain compatibility routes only
while proven backend integration consumers still use them.

- Payment-intent behavior reuses Finance Mode, currency, provider, and ledger rules; no new wallet funding rules were introduced.
- Activities expose the student’s registrations and attendance context, not an unrestricted school activity catalogue.
- Medical, transport assignment/location, library, and NFC/tracking data remain excluded because existing authorization is parent/admin or sensitive operational scope.
- Homework and materials are resolved through the student’s school-scoped enrollment class. These legacy tables do not carry an academic-year snapshot; this limitation is documented rather than hidden.
- OTP and phone authentication remain deferred.

M3.2 runtime verification proved authenticated ownership for payment intents and homework
submissions with isolated Student A/Student B/Student C records. Student A could create
and read its own payment intent and homework submission; same-school and cross-school
foreign resources were rejected, foreign invoice tampering was rejected, duplicate
submission was rejected, and payment-intent creation was idempotent. The M3 ownership
gates are closed. OTP, medical, transport, library, and NFC/tracking remain outside this
phase.
