# Backend Working-Tree Changes

## Dominant groups

### Academic and reporting refactor — large, mostly tracked

Changes span academic calendar/terms/years, attendance and attendance reports, classes, grade levels, subjects, class and teacher assignments, timetables, exams, grades, grading scales, homework, materials, teacher notes, and academic reports. The repeated pattern is DTO/controller/entity/repository/query/validation/statistics service changes.

This looks like a broad cross-module hardening/refactor wave rather than one isolated feature. Review it after schema and authorization because many queries now depend on effective school and academic context.

### People and parent flows — tracked

Students, teachers, and parents have query, validation, bulk, dashboard, controller, and test changes. Parent dashboard services include child attendance and grades. These changes are product-facing and tenant-sensitive.

### Engagement and notifications — tracked

Announcements/events, activities, messaging, notification recipients, outbox/idempotency, queue jobs, and notification sending/query services changed. The notification area includes a new untracked recipient DTO/entity and should be reviewed with queue and authorization behavior together.

### Finance, ledger, wallets, cafeteria, NFC, and devices — mixed and high risk

Tracked fee-finance changes are accompanied by untracked modules for finance reports, ledger, wallet, wallet funding, cafeteria, NFC, and devices. These are not safe to treat as one generic “operations” change because they contain payment, webhook, ledger, idempotency, device-secret, card-lifecycle, and cross-school data paths.

### School email-domain policy — mixed

The school service/controller and DTO index are modified, with an untracked DTO at `src/modules/platform/schools/dto/email-domain-policy.dto.ts` and an untracked migration at `prisma/migrations/20260329113000_school_email_domain_policy/migration.sql`.

### Seed and audit tooling — untracked/modified

`prisma/seed/seed.ts`, `prisma/seed/simple-seed.ts`, the untracked `prisma/seed/egypt/` tree, `prisma/seed/dev-smoke.ts`, `prisma/seed/dev-smoke.result.json`, and `prisma/tools/audit-school-email-policy.ts` appear to be development/verification support. They should not be bundled with production feature commits without a seed contract review.

## Exact high-risk backend paths

- `prisma/schema.prisma`
- `prisma/migrations/20260329190000_fees_finance_audience_payment_intents/migration.sql`
- `prisma/migrations/20260427121500_add_fee_payment_intent_invoice_ids/migration.sql`
- `prisma/migrations/20260330110000_add_timetables_term_id/migration.sql`
- `prisma/migrations/20260427120000_add_fee_invoice_term_id/migration.sql`
- `src/modules/platform/auth/guards/permissions.guard.ts`
- `src/modules/platform/auth/guards/school-scope.guard.ts`
- `src/common/tenant/tenant-context.interceptor.ts`
- `src/modules/operations/fees-finance/fees-finance.service.ts`
- `src/modules/operations/wallet-funding/wallet-funding.service.ts`
- `src/modules/operations/wallet-funding/wallet-funding-webhooks.controller.ts`
- `src/modules/operations/ledger/ledger.service.ts`
- `src/modules/operations/nfc/nfc.service.ts`
- `src/modules/operations/devices/devices.service.ts`
- `src/app.module.ts`

## Backend status interpretation

The backend build passed during the previous baseline audit, but unit tests had 12 failing suites. This makes broad “completed” classification unsafe until the change groups are tested independently.
