# Critical Business Flows

## Authentication and session flow

1. Public login validates credentials and records login context.
2. JWT access/refresh tokens are issued with role, persona, permission, school, and token-version context.
3. Protected requests pass global guards and establish effective school scope.
4. Refresh, logout, revoke-all, session termination, force-password-change, and persona switching are exposed.

## School onboarding and administration

Superadmin/ITSupport can create, update, soft-delete, restore, and inspect schools. School logo uploads are supported. School administrators can access school-scoped operations. Email-domain policy and domain replacement are implemented as a separate school configuration flow.

## Academic setup flow

An administrator creates an academic year, adds terms, configures grade levels/classes/subjects, assigns teachers to subjects/classes, creates timetables, and then uses those records for attendance, exams, grades, homework, and reports.

## Learning flow

Teachers create exams/homework/materials/notes, students or parents consume assigned content, teachers enter grades or grade submissions, and report modules aggregate results by school, class, student, year, and term.

## Attendance flow

Attendance supports manual and device-related recording, check-in/check-out paths, class-session records, realtime gateways, and reporting. NFC/device and transport flows can produce related operational events.

## Finance flow

The schema and current work include fee structures, invoices, installments, payments, intents, allocations, adjustments, reversals, day-close snapshots, ledger journals/postings, student wallets, top-ups, and cafeteria orders. The frontend exposes active finance, wallet, and cafeteria surfaces, but this phase did not run end-to-end payment or webhook verification.

## Communication flow

Announcements/events, messaging, notifications, templates, outbox events, queues, and multiple message providers are present. Background delivery and idempotency are part of the backend design.
