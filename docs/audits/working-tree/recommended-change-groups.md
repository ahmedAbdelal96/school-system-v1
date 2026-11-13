# Recommended Review and Commit Groups

These are review boundaries only. No commits were created.

## Recommended order

1. **Repository hygiene inventory** — separate logs/screenshots/build outputs and confirm whether they should be retained as evidence. Do not add ignore rules until ownership is confirmed.
2. **Schema and migrations** — review `prisma/schema.prisma` and each migration independently, including data/backfill and rollback plans.
3. **Authorization and tenancy** — review auth guards, tenant interceptor, school service, websocket auth, and cross-role tests.
4. **Academic foundation** — years, terms, calendar, grade levels, classes, subjects, assignments, timetables.
5. **Attendance and reporting** — attendance write paths, realtime gateway, report queries, and device/NFC integration points.
6. **People and parent access** — students, teachers, parents, parent-child linking, dashboard queries.
7. **Learning workflows** — exams, grades, grading scales, homework, materials, teacher notes.
8. **Engagement and notifications** — announcements/events, activities, messaging, queues, templates, outbox/idempotency.
9. **Finance core** — fees, invoices, payments, adjustments, reversals, day-close, finance reports.
10. **Ledger and wallets** — ledger postings, student wallets, wallet funding, gateway/webhook handling.
11. **NFC/devices/cafeteria** — device identity, event ingestion, card lifecycle, attendance gate, POS checkout.
12. **Frontend shared infrastructure** — API config/client, auth constants, navigation, shared forms.
13. **Frontend feature slices** — group each UI/API/type/localization slice with its backend contract and tests.
14. **Seeds and tooling** — Egypt seed set, smoke seed, audit scripts, and documentation separately from runtime code.

## Rules for future commits

- Do not combine schema/migration changes with unrelated UI cleanup.
- Keep payment, ledger, wallet, webhook, NFC, and tenant changes individually reviewable.
- Pair each frontend API/type change with the backend endpoint contract and a test or explicit test gap.
- Keep generated logs/screenshots out of product commits unless intentionally retained as release evidence.
- Preserve current uncommitted work until each group has an owner and review target.
