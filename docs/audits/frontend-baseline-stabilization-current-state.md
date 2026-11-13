# Phase C — Frontend Baseline Stabilization and Dashboard Runtime Health

## 1. Executive Summary

This is a discovery-only audit. No production code, Prisma schema, migration, seed data, package version, or database row was changed.

The previous Phase B closure report described three frontend blockers: Next.js `PageProps` errors, a `next/font/google` build failure, and the full lint baseline. The current re-run separates those findings:

- The initial direct TypeScript check did fail with 32 `TS2344` messages across 23 generated route validators under `.next/types`.
- A fresh `npm run build` completed successfully, and a second `npx tsc --noEmit` also completed successfully. The earlier TypeScript failure was caused by stale generated `.next/types` state, while the source still contains a migration-risk pattern: some dynamic pages type `params` synchronously even though Next.js 16 generated validators expect a Promise.
- The current production build completed successfully with Turbopack and generated 285 static pages. The earlier Google-font resolver failure was not reproducible in this run; the source still has a network/cache dependency through `next/font/google`.
- Full ESLint remains the only reproducible repository-wide check failure: 14 errors and 31 warnings, all outside the Phase B management-intelligence card/read-model files.
- The English route still renders root HTML attributes as `lang="ar" dir="rtl"`. This is confirmed in source and with a local browser check; the nested locale container is LTR.
- The current dashboard translation files contain the `dashboard.brief.*` keys and pass the i18n check. The historical missing-key symptom is not reproducible against the current worktree.
- The `/dashboard/executive` runtime error was not reproduced with an authenticated request during this audit. Its exact status and server exception remain unverified and should be isolated before changing the executive dashboard.

Final discovery decision: `DISCOVERY COMPLETE — READY FOR BASELINE FIX`.

## 2. Current Repository State

| Repository | Branch | HEAD | Status entries at audit start |
| --- | --- | --- | ---: |
| Frontend `school-dashboard` | `main` | `4c4e9eb9700e403a82bca8c94cad5692f53967e5` | 358 |
| Backend `nestjs-school-api-v1` | `main` | `7ce5c0d22c807182d5f7e7e2093390eb1309e13e` | 493 |

The worktrees already contained extensive uncommitted changes, including student, finance, partner, complaints, dashboard, translations, logs, and generated/temporary files. No reset, clean, checkout, commit, formatting pass, database command that writes data, dependency installation, or package/configuration edit was performed.

The older Phase B implementation and final-QA reports contain historical results from an earlier generated/build state. This report records the current re-run and should be used for the Phase C baseline decision; the older documents were not silently rewritten.

## 3. Exact TypeScript Error Inventory

### Initial check before a fresh build

Command: `npx tsc --noEmit`

Result: exit code 1, 32 `TS2344` error lines, 23 unique generated route targets. The errors all came from `.next/types/.../page.ts`, not from a direct source-file diagnostic. The repeated message was one of:

- source `{ params: ... }` did not satisfy generated `PageProps` because generated `params` was `Promise<any>`;
- source `PageProps` did not satisfy the generated route `PageProps` for the same Promise-versus-object mismatch.

Affected unique source routes:

- `src/app/[locale]/admin/academics/class-subjects/{page,new,[id]/edit}/page.tsx`
- `src/app/[locale]/admin/academics/teacher-subjects/{page,new,[id]/edit}/page.tsx`
- `src/app/[locale]/admin/classes/[id]/page.tsx`
- `src/app/[locale]/admin/exams/[id]/results/page.tsx`
- `src/app/[locale]/admin/nfc/students/[studentId]/card-history/page.tsx`
- `src/app/[locale]/admin/nfc/students/[studentId]/card/page.tsx`
- `src/app/[locale]/admin/nfc/tags/[id]/page.tsx`
- `src/app/[locale]/admin/reports/attendance/students/[studentId]/page.tsx`
- `src/app/[locale]/parent/children/[studentId]/{page,attendance,grades,medical}/page.tsx`
- `src/app/[locale]/parent/reports/attendance/[studentId]/page.tsx`
- `src/app/[locale]/student/exams/{page,[id]}/page.tsx`
- `src/app/[locale]/teacher/exams/{page,new,[id]/results}/page.tsx`
- `src/app/[locale]/teacher/reports/attendance/students/[studentId]/page.tsx`

### After a fresh production build

Commands:

- `npm run build`
- `npx tsc --noEmit`

Results:

- Turbopack production build: passed.
- TypeScript after build: passed with exit code 0.
- The route validator files that caused the original failures were no longer present under `.next/types` after the successful build; only normal generated dev type support files remained.

Classification: `CONFIRMED` stale generated-state failure, with `LIKELY` source migration drift. The stale `.next/types` artifacts are the immediate cause of the observed failure. The synchronous `params` declarations in the affected source pages are a real compatibility risk if the current Next.js 16 validator state is regenerated by another command/version, but they are not a current compile failure after the clean build.

## 4. Next.js 16 PageProps Root-Cause Analysis

The repository uses Next.js `16.0.10`, React `19.2.1`, TypeScript `5.9.3`, and the App Router. Next.js generated route validators define:

```ts
params?: Promise<SegmentParams>
searchParams?: Promise<any>
```

Several pages still use the pre-Next-16 shape, for example:

```ts
{ params: { locale: string } }
```

or destructure a synchronous `PageProps` object in a dynamic route. Other pages already use `params: Promise<{ locale: string }>` and `await params`. The codebase therefore has two route-parameter conventions.

Root-cause inventory:

| Finding | Classification | Evidence | Risk |
| --- | --- | --- | --- |
| Stale `.next/types` emitted the failing Promise contract | `CONFIRMED` / `ENVIRONMENTAL` | 32 failures disappeared after successful build and second TypeScript check | A developer can see false failures depending on the prior Next command/state |
| 23 source routes use the synchronous convention or mixed metadata/page conventions | `CONFIRMED` / `LIKELY` | Direct source inspection | Future generated validators may fail again; route behavior should be preserved while awaiting params |
| One universal type abstraction is already present | `NEEDS DECISION` | No shared local `PageProps` helper was found; pages use repeated inline types | A future fix can standardize the contract, but broad mechanical editing is risky in the dirty worktree |
| Next.js patch mismatch | `CONFIRMED` | `next@16.0.10` and `eslint-config-next@16.0.7` | Can produce inconsistent tooling expectations; package alignment belongs in a controlled dependency phase |

One architectural fix could address most errors: standardize dynamic route `params` as Promises and await them in page/metadata functions. It must be implemented as a separate phase with route smoke tests, because it touches 23 routes across admin, parent, student, teacher, NFC, reports, and academic modules.

No Phase B route uses the failing inline parameter pattern in its own implementation, and no Phase B route behavior was changed during this audit.

## 5. ESLint Error Inventory

Command: `npm run lint`

Current result: exit code 1, **14 errors and 31 warnings**.

The 14 emitted errors represent seven unique source locations; React Compiler emits repeated diagnostics for some inferred dependency differences.

| Unique location | Rule | Exact issue | Classification | Separate-fix scope |
| --- | --- | --- | --- | --- |
| `src/components/employee/EmployeeCommandCenter.tsx:75` | `react-hooks/preserve-manual-memoization` | `mappedAlerts` manually lists `[filteredItems, isAr]`, while the compiler infers `handleComplete` as a dependency | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Employee command center hook correctness/performance |
| `src/features/dashboard/components/ExecutiveRiskCenter.tsx:41` | `react-hooks/preserve-manual-memoization` | `combinedItems` omits inferred `domainSuccessMap` and `handleComplete` dependencies | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Executive dashboard hook correctness/performance |
| `src/features/fees-finance/components/SiblingDiscountPreviewModal.tsx:44` | `react-hooks/preserve-manual-memoization` | Optional-chain dependency `[result?.families, searchTerm]` does not match the compiler's inferred `result.families` | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Finance UI memoization review |
| `src/features/fees-finance/components/SiblingPolicyCard.tsx:48` | `react-hooks/set-state-in-effect` | Multiple state setters run synchronously inside an effect when `policyData` changes | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Finance form state derivation review |
| `src/features/parents/components/family-360/Family360Workspace.tsx:40` | `react-hooks/preserve-manual-memoization` | Timeline memo dependency differs from inferred `data.timeline` | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Family 360 memoization review |
| `src/features/parents/components/family-360/Family360Workspace.tsx:64` | `react-hooks/preserve-manual-memoization` | Risk memo dependency is narrower than inferred `data` | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Family 360 memoization review |
| `src/features/parents/components/family-360/Family360Workspace.tsx:213` | `react/no-children-prop` | `children` is passed as a prop instead of nested JSX children | `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B` | Component API cleanup |

No ESLint error points to `ManagementIntelligenceCard.tsx`, `DashboardPage.tsx`, or `operational-intelligence.ts`.

Warning inventory:

| Rule | Count | Files/modules | Classification |
| --- | ---: | --- | --- |
| `react-hooks/exhaustive-deps` | 11 | teacher attendance/homework/classes pages, `EmployeeCommandCenter`, activity attendance, bulk attendance, `ExecutiveRiskCenter` | `PRE-EXISTING`, `OUTSIDE PHASE B`; review for correctness before cleanup |
| `@next/next/no-img-element` | 10 | super-admin school/user detail, library, medical, schools, students, Student 360, teachers, users | `PRE-EXISTING`, `OUTSIDE PHASE B`; performance/accessibility cleanup |
| `react-hooks/incompatible-library` | 10 | event, exam, grade-level, grading-scale, homework, student, subject-material, teacher-note, teacher, timetable forms | `PRE-EXISTING`, `OUTSIDE PHASE B`; React Hook Form `watch()` compatibility warning |

No suppression, ignore, skipped test, weakened rule, or lint configuration change was made.

## 6. React Compiler Analysis

The active ESLint configuration is `eslint-config-next/core-web-vitals` with `eslint-plugin-react-hooks` 7.0.0. The compiler diagnostics are not caused by Phase B and are not all false positives:

- `preserve-manual-memoization` identifies dependency arrays that are less complete or less specific than the values read by the callback. This is a legitimate maintainability/performance risk, although the safest fix must preserve the intended memoization semantics.
- `set-state-in-effect` identifies synchronous derived state in an effect. It can cause an avoidable cascading render and should be addressed in a finance-specific cleanup phase, not by disabling the rule.
- `react/no-children-prop` is a normal component API correctness/style finding.
- `incompatible-library` warnings are expected around React Hook Form's `watch()` API under compiler analysis. They are warnings, not proof that each form is broken; each form should be reviewed when its state model is changed.

Classification: `CONFIRMED` lint debt, `PRE-EXISTING`, `OUTSIDE PHASE B`. No evidence supports disabling the compiler rules globally.

## 7. Production Build Root-Cause Analysis

### Turbopack

Current command: `npm run build`.

Current result: **passed**. The build reported Next.js `16.0.10`, compiled successfully in approximately 61 seconds, type-checked, collected page data, generated 285 static pages, and finalized route optimization.

The previous `next/font/google` resolver failure was not reproduced. The root layout still imports `Noto_Kufi_Arabic` and `Inter` from `next/font/google`, so the build remains dependent on the Next font resolver and available cache/network behavior.

Classification of the previous failure: `ENVIRONMENTAL` / `LIKELY`, not currently confirmed. It should not be “fixed” by replacing fonts or changing configuration during this discovery phase.

### Webpack/fallback

`next.config.ts` contains both a custom `webpack` SVG rule and a Turbopack SVG rule, but no repository script or documented fallback build command was found. The current Turbopack build passes, so a fallback build was not needed and was not invented.

### Generated state

The initial `.next/types` errors and the successful subsequent build show that generated state materially affects the direct TypeScript result. `.next` is generated output and is ignored by the active ESLint configuration. Future verification must build or otherwise regenerate route types before interpreting direct `tsc` results.

## 8. Daily Executive Brief Audit

### Current implementation

- `DashboardPage` calls both `useExecutiveDashboard()` and `useOperationalIntelligence()`.
- `DailyExecutiveBriefCard` renders `intelligenceData.dailyBrief`, not the `/dashboard/executive` response.
- `dashboardApi.getExecutiveDashboard()` calls `/dashboard/executive`.
- `dashboardApi.getOperationalIntelligence()` calls `/dashboard/intelligence`.
- Backend `OperationalIntelligenceService` constructs the daily brief used by the Phase B dashboard flow.
- Backend `DashboardService` remains a separate, older executive cockpit endpoint.

The Daily Executive Brief is therefore active main-dashboard functionality and not an abandoned path.

### Translation keys

Both `messages/en/dashboard.json` and `messages/ar/dashboard.json` currently contain:

`brief.campusHealth`, `brief.critical`, `brief.warnings`, `brief.opportunities`, `brief.financialStatus`, `brief.academicPosture`, `brief.campusAttendance`, and `brief.familyAndCohort`.

`npm run check:i18n` passes, and the production build passes. The earlier missing-key browser symptom is not reproducible against this current worktree.

Classification: historical symptom `PRE-EXISTING` / `ENVIRONMENTAL`; current missing translations `NOT CONFIRMED`.

### `/dashboard/executive` runtime error

The endpoint is correctly declared by the backend controller and has unit coverage. The current backend dashboard tests pass. A read-only development database inspection identified:

- database `smart_school_system` on local PostgreSQL port 5432;
- three non-deleted schools;
- zero rows with academic-year status `Active`.

`DashboardService` uses optional chaining for a missing active year and supplies fallback header labels, so the zero-active-year condition alone does not prove the API error. The exact authenticated HTTP status, response body, and server exception were not captured in this audit; an unauthenticated request would only prove the expected auth guard behavior, not the reported runtime failure.

Classification: `NEEDS FURTHER INVESTIGATION`. The likely investigation targets are the authenticated tenant context, the live backend process/version, or a database/query error in the older executive service. No backend change is justified from the current evidence.

### Error handling gap

`DashboardPage` consumes `executiveData` and `isExecutiveLoading` but does not render a dedicated executive-query error state. If `/dashboard/executive` fails while `/dashboard/intelligence` succeeds, the page can partially render without clearly explaining which source failed.

Classification: `CONFIRMED`, `OUTSIDE PHASE B`, `PRE-EXISTING`. This should be addressed as a dashboard resilience phase after capturing the actual response contract.

## 9. Locale / RTL / LTR Audit

### Confirmed cause

`src/app/layout.tsx` is the root layout outside the `[locale]` segment. It declares optional locale params and defaults to Arabic:

```ts
const locale = resolvedParams.locale || "ar";
```

It therefore emits `<html lang="ar" dir="rtl">` for the English route. `src/app/[locale]/layout.tsx` correctly awaits the locale and applies `dir="ltr"` or `dir="rtl"` only to a nested `<div>`.

A local Playwright check at `http://localhost:3001/en/signin` confirmed:

- root HTML `lang="ar"`;
- root HTML `dir="rtl"`;
- nested locale container `dir="ltr"`;
- visible page content in English.

Classification: `CONFIRMED`, `PRE-EXISTING`, `OUTSIDE PHASE B`.

### Impact

- Accessibility: English pages are announced with the wrong document language by screen readers and assistive tooling.
- Browser behavior: document-level language-sensitive features and form behavior may use Arabic defaults.
- CSS/layout: most page descendants inherit the nested LTR direction, but body-level portals, overlays, toasts, and other root-mounted elements can still inherit the root RTL direction.
- Metadata and automation: language-sensitive crawlers and browser tooling can observe the wrong language.

Arabic pages currently receive the intended root attributes. A future fix must preserve that behavior and test both locales, portals, forms, and screen readers; no fix was applied.

## 10. E2E / Viewport Infrastructure Audit

Repository findings:

- No `playwright.config.*`, Cypress config, Puppeteer config, browser test directory, or viewport test script was found in the frontend repository.
- `playwright@1.51.1` is installed in `node_modules` as an **extraneous** package; it is not declared in `package.json` as a project dependency.
- Chromium is installed at `C:\Users\Abdelal\AppData\Local\ms-playwright\chromium-1161\chrome-win\chrome.exe`.
- `npx playwright screenshot --help` confirms support for `--viewport-size`, `--device`, `--load-storage`, `--save-storage`, and persistent screenshot output.

The repository can therefore produce the required viewport evidence without installing new tooling, but it has no checked-in authenticated test harness. A later phase can use either:

```text
npx playwright screenshot --viewport-size="1440,900" --load-storage=<approved-state.json> <url> <evidence.png>
npx playwright screenshot --viewport-size="1024,800" --load-storage=<approved-state.json> <url> <evidence.png>
npx playwright screenshot --viewport-size="390,844" --load-storage=<approved-state.json> <url> <evidence.png>
```

or a small checked-in Playwright test with `page.setViewportSize()` and an explicitly created, isolated authenticated storage state. No storage state or screenshot was created in this discovery pass.

Classification: infrastructure capability `CONFIRMED`; checked-in E2E harness `MISSING`; no new tool installation is required for the future evidence phase.

## 11. Phase B Regression Assessment

Current checks:

- Targeted frontend ESLint for `ManagementIntelligenceCard.tsx`, `DashboardPage.tsx`, and `operational-intelligence.ts`: passed.
- `npm run check:i18n`: passed.
- `npm run check:nav`: passed.
- Backend Phase B/dashboard focused Jest: 3 suites, 12 tests passed.
- Backend build: passed.
- Frontend production build: passed.
- Frontend TypeScript after build: passed.

The Phase B card is not present in the full-lint error inventory. The management read model and security/masking tests remain green. No confirmed Phase B regression was found.

Phase B status: `NO CONFIRMED REGRESSION`.

## 12. Dependency / Version Findings

| Dependency/tool | Current value | Finding |
| --- | --- | --- |
| Node.js | `v24.13.0` | Current environment; not changed |
| npm | `11.6.2` | Current environment; lockfile is present |
| Next.js | `16.0.10` | Application runtime |
| `eslint-config-next` | `16.0.7` | Patch-level mismatch with Next.js; `NEEDS DECISION` before dependency changes |
| React / React DOM | `19.2.1` | Current installed versions |
| TypeScript | `5.9.3` | Current installed version |
| next-intl | `4.7.0` resolved range | Locale provider and request config |
| Playwright | `1.51.1` extraneous | Available locally but not declared or configured |

No version, lockfile, package, or configuration change is authorized by this phase.

## 13. Risk Assessment

| Risk | Classification | Severity | Reason |
| --- | --- | --- | --- |
| Stale generated `.next/types` can make direct TypeScript look broken | `CONFIRMED`, `ENVIRONMENTAL` | Medium | The failure disappeared after build; verification order is not documented in scripts |
| Mixed synchronous/Promise route params across 23 pages | `CONFIRMED`, `LIKELY` | High | Future Next.js generated validators may fail again; broad route change could affect behavior |
| Full lint fails on hook memoization/state and component API issues | `CONFIRMED`, `PRE-EXISTING` | High | 14 errors block a clean baseline but are unrelated to Phase B |
| Full lint has 31 warnings | `CONFIRMED`, `PRE-EXISTING` | Medium | 11 hook dependency, 10 image, and 10 library-compatibility warnings |
| English root document is Arabic RTL | `CONFIRMED`, `PRE-EXISTING` | Medium/High | Accessibility and portal/layout risk |
| `/dashboard/executive` authenticated runtime failure | `NEEDS FURTHER INVESTIGATION` | Unknown | No exact HTTP/server evidence captured; code and unit tests pass |
| Google font resolver depends on environment/cache/network | `LIKELY`, `ENVIRONMENTAL` | Medium | Previous failure not reproduced; source still imports `next/font/google` |
| Next and eslint-config-next patch mismatch | `CONFIRMED`, `NEEDS DECISION` | Medium | Tooling drift may amplify generated/lint differences |
| Missing checked-in authenticated viewport harness | `CONFIRMED` | Medium | Playwright exists locally but no reproducible project test or storage setup exists |

## 14. Recommended Fix Groups

1. **Generated-state and Next route contract group**
   - Why: make `tsc` deterministic and remove the 23-route mixed convention.
   - Change: standardize async `params`/`searchParams`, then document or script the required build/type-check order.
   - Affects: admin, parent, student, teacher, NFC, report, and academic routes.
   - Verify: clean generated state, `npm run build`, `npx tsc --noEmit`, navigation check, and route smoke tests for representative locales/personas.

2. **React Compiler correctness group**
   - Why: remove 14 lint errors without suppressions.
   - Change: repair memo dependencies, derived state, and `children` composition in the seven unique locations.
   - Affects: Employee Command Center, Executive Risk Center, Family 360, and finance sibling UI.
   - Verify: focused lint, full lint, targeted component tests/browser checks, and no stale UI behavior.

3. **Dashboard runtime resilience group**
   - Why: capture and fix the exact `/dashboard/executive` failure, then provide an explicit partial/error state when the legacy executive query fails.
   - Change: first reproduce with authenticated request and backend log correlation; only then alter the correct layer.
   - Affects: `DashboardPage`, executive API client, and possibly the backend executive service.
   - Verify: admin/manager/persona requests, tenant scope, permission masking, fallback rendering, and server-error mapping.

4. **Locale document contract group**
   - Why: correct root HTML language/direction for English while preserving Arabic.
   - Change: move locale-aware document attributes to the correct route boundary or another supported Next.js pattern.
   - Affects: all localized pages, root-mounted portals, metadata, and accessibility.
   - Verify: both routes with exact `lang`/`dir`, RTL/LTR visual checks, form direction, toast/modal portals, and screen-reader smoke.

5. **Viewport evidence group**
   - Why: close responsive evidence for Phase B and future dashboard work.
   - Change: add only the smallest authenticated Playwright harness/storage setup if the team wants persistent CI evidence.
   - Affects: test infrastructure only, not product behavior.
   - Verify: `1440x900`, `1024x800`, `390x844`, Arabic/English, screenshots with persistent paths, and no horizontal overflow.

6. **Dependency alignment decision**
   - Why: remove the Next/eslint-config-next patch mismatch.
   - Change: align versions only after a dependency review and lockfile verification.
   - Affects: generated route types, lint rules, font/build behavior.
   - Verify: install-free reproduction first, then controlled dependency update in its own change set.

## 15. Recommended Phase Boundaries

- Phase C.1: deterministic generated-state and Next route contract stabilization.
- Phase C.2: React Compiler and high-value lint error cleanup.
- Phase C.3: authenticated `/dashboard/executive` runtime reproduction and dashboard error states.
- Phase C.4: locale document `lang`/`dir` correction and accessibility verification.
- Phase C.5: authenticated Playwright viewport evidence and responsive closure.
- Separate dependency-maintenance phase: Next/eslint-config-next alignment only after decisions.

Partner Management, Complaints business semantics, Finance rules, Prisma/schema, and Phase B read-model semantics must remain outside these phases unless a separate approved task expands scope.

## 16. What MUST NOT Be Changed

- Do not disable React Compiler or add blanket ESLint suppressions.
- Do not exclude real source directories from TypeScript or ESLint to hide errors.
- Do not replace typed route props with `any`, `@ts-ignore`, or unsafe casts.
- Do not remove routes, tests, or dashboard calls merely to make checks green.
- Do not change Phase B metric definitions, permission masking, tenant scope, or drill-down semantics.
- Do not alter Partner Management, Complaints, Finance, Prisma, migrations, seeds, or database data in the frontend baseline phase.
- Do not replace Google fonts or change package versions without a separate dependency decision.

## 17. Exact Proposed Next Execution Order

1. Preserve this audit and capture a clean worktree snapshot for the implementation phase.
2. Reproduce the generated-state behavior with the approved Next.js version and document the deterministic type-check sequence.
3. Fix and test the 23 async route-parameter contracts in small route-domain batches.
4. Run navigation, i18n, TypeScript, build, and representative route smoke checks after each batch.
5. Fix the seven unique React Compiler/error locations without touching unrelated warnings.
6. Reproduce `/dashboard/executive` using one authenticated development user, exact request/response, backend log correlation, and the current database identity; do not infer the cause from a generic console message.
7. Add or correct explicit executive-query error/partial rendering only if step 6 confirms the needed contract.
8. Fix root HTML locale attributes and verify Arabic/English plus portal behavior.
9. Use the available Playwright Chromium with isolated authenticated state for the three required viewport sizes.
10. Re-run Phase B focused tests, frontend targeted lint, full lint, TypeScript, production build, navigation, i18n, and the authenticated responsive evidence suite.

## 18. Verification Plan for the Future Fix Phase

Backend:

- Existing Phase B focused Jest suites.
- Backend build and relevant lint.
- Authenticated `/dashboard/executive` and `/dashboard/intelligence` requests with school scope and permission variants.

Frontend:

- `npm run check:i18n`
- `npm run check:nav`
- `npx tsc --noEmit` after the approved generated-state step
- `npm run lint`
- `npm run build`
- Focused lint for each changed route/component batch
- Playwright screenshots/checks at `1440x900`, `1024x800`, and `390x844`

For every failure, record the exact source file, generated file if applicable, rule/HTTP status, classification, and whether the result changes Phase B behavior. No baseline exception should be closed solely because a check was suppressed or skipped.

## 19. Final Discovery Status

### Findings Summary

| Area | Status | Root Cause | Scope | Recommended Action |
| --- | --- | --- | --- | --- |
| PageProps TypeScript | Stale failure reproduced, current check passes | Old `.next/types` plus mixed route conventions | Frontend baseline | Fix route contracts in C.1; make verification deterministic |
| ESLint | Failing | Seven unique hook/component correctness locations; 31 warnings | Frontend baseline | C.2 targeted cleanup |
| Production build | Current pass | Previous font failure not reproducible; external font dependency remains | Environment/tooling | Monitor; separate dependency decision if repeated |
| Daily Brief translations | Current pass | Keys exist and i18n check passes | Dashboard runtime | Do not modify now; investigate historical stale state if it recurs |
| `/dashboard/executive` | Unresolved | Authenticated runtime evidence missing | Dashboard runtime | Reproduce in C.3 before changing code |
| Locale document attributes | Confirmed defect | Root layout defaults to Arabic outside locale segment | Application-wide frontend | C.4 locale/accessibility fix |
| Viewport evidence | Tooling available, harness absent | Extraneous Playwright package and installed Chromium, no checked-in config | QA infrastructure | C.5 isolated evidence harness |
| Phase B regression | None found | Focused checks and build pass; no Phase B lint errors | Phase B | Keep Phase B unchanged |

### Proposed Execution Phases

1. C.1 generated-state and route contracts.
2. C.2 React Compiler errors.
3. C.3 authenticated dashboard runtime.
4. C.4 locale/accessibility.
5. C.5 viewport evidence.

### Blockers for Dashboard Baseline Closure

- Full frontend lint still exits non-zero with 14 errors and 31 warnings.
- Root document locale attributes are incorrect for English routes.
- Authenticated `/dashboard/executive` runtime failure remains unverified and therefore cannot be safely closed.
- No checked-in authenticated viewport harness exists, although local Playwright capability is available.

The previous PageProps and font-build findings are not current hard blockers after the fresh build; they remain compatibility risks to address deliberately.

### Phase B Status

`NO CONFIRMED REGRESSION`.

The Phase B read model, management card, translations, drill-down routes, permission masking, focused tests, TypeScript, and production build are clean in the current audit run.

### Final Discovery Decision

`DISCOVERY COMPLETE — READY FOR BASELINE FIX`.

No implementation was performed in Phase C. The next phase may begin with the smallest route-contract and lint fixes, while keeping dashboard business semantics and unrelated domain modules isolated.
