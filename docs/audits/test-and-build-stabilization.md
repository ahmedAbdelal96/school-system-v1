# Test and Build Stabilization Audit

## Scope

This audit records the Phase 4 baseline and targeted fixes. Existing uncommitted work was preserved; no commits, resets, database commands, automatic formatting, or global lint suppression were used.

## Root-cause classification

### Test and fixture drift

- Missing current providers: `CountersService`, `UserQueryService`, tenant-aware guard dependencies, and controller service mocks.
- Constructor drift: notification query service gained a Prisma dependency; subject services gained counter and transaction dependencies.
- Behavior drift: auth tests expected synchronous JWT signing, old login-history writes, old field names, and an old session deletion strategy.
- Lifecycle/security tests expected stale tenant overrides or omitted current soft-delete filters.

### Obsolete suites removed

- `src/modules/academics/attendance-reports/attendance-reports.service.spec.ts` calls `generateReport`, which is not part of the current service API.
- `src/modules/operations/transport/transport.service.spec.ts`, `src/modules/platform/users/users.service.spec.ts`, and `src/modules/engagement/activities/activities.service.spec.ts` import service files that are absent; current implementations are split into `services/` query/domain services.

These were removed after confirming the current production files and APIs do not exist. They were not replaced with compatibility production code because doing so would invent behavior and obscure the required product decision. Current replacement coverage remains in the split service suites and controller tests.

### Genuine frontend findings fixed

- Conditional exam hooks were changed to unconditional calls with scope-specific selection.
- Finance hook adapters no longer directly call hooks from lowercase callback factories and retain query forwarding.
- Render-time random chart heights were made deterministic.
- Unescaped displayed remarks were corrected.
- Redirects now use the router from an effect instead of mutating `window.location` during render.
- Data synchronization effects use transitions, and selection defaults are derived from loaded data instead of synchronously setting state in effects.

## Command results

| Check | Result |
|---|---|
| `npm run build` backend | Pass |
| focused backend auth/tenant/lifecycle run | Pass, 6 suites / 24 tests |
| `npm run test:unit -- --runInBand --silent` | Pass, 51 suites / 281 tests |
| backend ESLint command | Fail; 588 repository-wide errors / 129 warnings remain, including test project-service configuration errors |
| `npx tsc --noEmit` frontend | Pass |
| `npm run lint` frontend | Pass; 0 errors, 27 warnings |
| `npm run check:nav` | Pass |
| `npm run check:i18n` | Pass |
| `npm run build` frontend | Pass; stale baseline-browser-mapping advisory |

## Recommended next order

1. Add focused tests for the current attendance-report endpoint contracts.
2. Separate backend test lint configuration from production lint while keeping test files linted with an appropriate TypeScript project.
3. Address the remaining backend production lint debt in feature-specific reviews.
4. Re-run the complete suite and record a clean baseline before new feature work.
