# Working-Tree Risk Classification

## Critical review before new feature work

### Database and migrations

`prisma/schema.prisma` adds device/NFC lifecycle, wallet top-up, gateway, ledger, fee-intent, and email-domain concepts. The migration set includes payment-intent tables, invoice/term links, timetable/term links, and school email-domain policy. Verify migration order, foreign keys, idempotency uniqueness, rollback/recovery, and existing data compatibility before adding more schema work.

### Authentication and tenant isolation

Review `src/modules/platform/auth/guards/permissions.guard.ts`, `role.guard.ts`, `school-scope.guard.ts`, `ws-jwt.guard.ts`, `src/common/tenant/tenant-context.interceptor.ts`, and the auth/school services. These changes affect every endpoint, websocket, and background flow. Verify company-level targeting, permission bypasses, token freshness, and cross-school rejection.

### Finance and payments

Review fees/finance, payment intents, wallet funding, Paymob/webhooks, ledger postings, adjustments/reversals, and day-close together. Partial review can create inconsistent money state even if each controller compiles.

### Device/NFC/cafeteria

Review device secrets, event idempotency, card lifecycle, attendance application, NFC cafeteria checkout, and student-wallet deductions as one operational boundary.

## High risk

- `src/app.module.ts` because module registration and global guards/interceptors changed.
- `prisma/seed/` because seed changes can alter test/demo assumptions.
- Shared frontend API/auth/navigation files.
- Parent dashboard and child finance routes.
- Any report query changed to accept or resolve `schoolId`.

## Medium risk

- Academic CRUD/report refactors.
- People and parent dashboard service changes.
- Notifications, outbox, queue, and message-provider changes.
- Shared frontend form/components and localization catalogs.

## Low risk or separable

- Isolated DTO/entity barrel exports when verified by their module.
- Individual UI presentation changes with no API/auth changes.
- Documentation-only additions.

## Likely generated or temporary

Backend logs are covered by the backend `*.log` ignore rule and are shown as ignored artifacts. Frontend logs and PNG smoke captures are untracked and not covered by the current frontend ignore rules. No `.gitignore` file was changed.

## Unclear classification

The workspace does not contain commit metadata tying individual files to feature branches, so the academic/reporting refactor and the finance/NFC implementation may be from multiple efforts. File paths and content indicate logical groups, but authorship and intended release boundaries cannot be proven from the working tree alone.
