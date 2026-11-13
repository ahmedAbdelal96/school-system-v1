# Operational Requests Verification

## Automated checks

Backend:

```text
npx prisma validate
npx prisma generate
npx prisma migrate status
npx jest --config=jest.config.ts --runInBand src/modules/operations/operational-requests/operational-requests.service.spec.ts
npm run test:unit -- --runInBand
npm run build
npx eslint src/modules/operations/operational-requests src/modules/platform/audit-logs/dto/query-audit-logs.dto.ts src/app.module.ts
```

Frontend:

```text
npx tsc --noEmit
npm run check:i18n
npm run check:nav
npx eslint src/features/operational-requests src/config/navigation/admin.tsx src/config/navigation/parent.tsx src/config/navigation/teacher.tsx src/config/navigation/hr.tsx src/config/navigation-items.tsx src/i18n/request.ts src/proxy.ts
npm run build
```

## Covered backend cases

- Parent cannot submit for an unlinked child.
- Parent request requires an active academic enrollment.
- Pending cancellation is protected against a competing terminal transition.
- The full backend suite preserves auth, tenant, academic lifecycle, placement, finance, and wallet regressions.

## Manual checks still required

Use fresh authenticated accounts in a development browser to verify the complete parent, staff, teacher, and management flows, including attachment selection and responsive Arabic/English rendering. Do not use production accounts or data.

