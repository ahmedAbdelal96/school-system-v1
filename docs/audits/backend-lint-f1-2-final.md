# F1.2 Backend Lint Baseline

The pre-F1.2 baseline was **644 errors / 203 warnings**. The final F1.2 run currently reports **706 errors / 204 warnings**. The increase is concentrated in the large `ledger.service.ts`, where the new currency-resolution, reconciliation, and readiness-gate methods add 121 lint findings (primarily `prettier/prettier`, plus existing safety rules). This is a real F1.2 closure blocker, not a configuration exclusion.

The largest categories remain historical `prettier/prettier` violations and existing TypeScript ESLint safety rules in academic, engagement, cache, auth, wallet, report, and ledger modules. The focused F1.2 DTO/entity/controller and school-setup module checks pass; the new service methods still need targeted lint cleanup before the full baseline can be called clean.

The full-lint zero-error closure criterion is therefore not met. No global rule was disabled, no broad source exclusion was added, and no blanket suppression was used. `npm run build`, Prisma validation/generation/migration status, unit tests, and focused frontend checks remain independent green signals; they do not replace the full lint requirement.
