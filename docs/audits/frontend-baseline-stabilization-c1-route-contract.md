# Phase C.1 — Next.js 16 Route Contract & Generated-State Stabilization

## Final status

**PASS**

Phase C.1 is complete for the affected route contracts. The frontend now uses Promise-based `params` contracts for the dynamic routes identified by the generated Next.js validators. No backend, database, Prisma, package, configuration, business, localization, or authentication behavior was changed.

## Scope and root cause

The affected pages used the pre-Next.js 15 synchronous form, for example:

```ts
{ params: { locale: string } }
```

Next.js 16 generated route validators require:

```ts
{ params: Promise<{ locale: string }> }
```

The initial `npx tsc --noEmit` failure was emitted from `.next/types/.../page.ts` route validators and reported 32 lines across 23 source pages. A fresh build regenerated the state and temporarily removed the error, but the source contracts remained mixed. C.1 corrected the source contracts instead of relying on generated-state refreshes.

No affected page used a synchronous `searchParams` page prop. Existing `params.*` calls in other client pages are `useParams()` usage, not page-prop contracts, and were outside this generated-validator failure set.

## Affected routes and implementation pattern

The following source pages were standardized:

- `school-dashboard/src/app/[locale]/admin/academics/class-subjects/[id]/edit/page.tsx`
- `school-dashboard/src/app/[locale]/admin/academics/class-subjects/new/page.tsx`
- `school-dashboard/src/app/[locale]/admin/academics/class-subjects/page.tsx`
- `school-dashboard/src/app/[locale]/admin/academics/teacher-subjects/[id]/edit/page.tsx`
- `school-dashboard/src/app/[locale]/admin/academics/teacher-subjects/new/page.tsx`
- `school-dashboard/src/app/[locale]/admin/academics/teacher-subjects/page.tsx`
- `school-dashboard/src/app/[locale]/admin/classes/[id]/page.tsx`
- `school-dashboard/src/app/[locale]/admin/exams/[id]/results/page.tsx`
- `school-dashboard/src/app/[locale]/admin/nfc/students/[studentId]/card-history/page.tsx`
- `school-dashboard/src/app/[locale]/admin/nfc/students/[studentId]/card/page.tsx`
- `school-dashboard/src/app/[locale]/admin/nfc/tags/[id]/page.tsx`
- `school-dashboard/src/app/[locale]/admin/reports/attendance/students/[studentId]/page.tsx`
- `school-dashboard/src/app/[locale]/parent/children/[studentId]/attendance/page.tsx`
- `school-dashboard/src/app/[locale]/parent/children/[studentId]/grades/page.tsx`
- `school-dashboard/src/app/[locale]/parent/children/[studentId]/medical/page.tsx`
- `school-dashboard/src/app/[locale]/parent/children/[studentId]/page.tsx`
- `school-dashboard/src/app/[locale]/parent/reports/attendance/[studentId]/page.tsx`
- `school-dashboard/src/app/[locale]/student/exams/[id]/page.tsx`
- `school-dashboard/src/app/[locale]/student/exams/page.tsx`
- `school-dashboard/src/app/[locale]/teacher/exams/[id]/results/page.tsx`
- `school-dashboard/src/app/[locale]/teacher/exams/new/page.tsx`
- `school-dashboard/src/app/[locale]/teacher/exams/page.tsx`
- `school-dashboard/src/app/[locale]/teacher/reports/attendance/students/[studentId]/page.tsx`

Server pages and metadata functions await `params` before reading route values. Client pages preserve their existing client boundary and use React 19 `use(params)` rather than becoming async client components.

## Batch verification

Each domain batch was checked before continuing:

| Batch | Scope | TypeScript | Focused lint | Navigation | i18n |
| --- | --- | --- | --- | --- | --- |
| 1 | Academic class/teacher subjects | PASS | PASS | PASS | PASS |
| 2 | Admin class and exam results | PASS | PASS | PASS | PASS |
| 3 | NFC student/tag routes | PASS | PASS | PASS | PASS |
| 4 | Attendance report routes | PASS | PASS | PASS | PASS |
| 5 | Parent child routes | PASS | PASS | PASS | PASS |
| 6 | Student and teacher exam routes | PASS | PASS | PASS | PASS |

## Final verification

- `npx tsc --noEmit` — **PASS**
- Focused ESLint over all 23 affected route files — **PASS**, zero errors and zero warnings for the selected files
- `npm run check:nav` — **PASS**
- `npm run check:i18n` — **PASS**
- `npm run build` — **PASS**
  - Next.js 16.0.10
  - TypeScript build phase passed
  - 285/285 static pages generated
  - affected routes appeared in the final route manifest
- HTTP route smoke against the running local frontend — **PASS** for `/ar/signin`, `/en/signin`, and representative affected route URLs; the routes returned HTTP 200. Protected business data was not asserted without an authenticated test account.
- `npm run lint` — **14 errors / 31 warnings**, all in the existing C.2 lint-debt baseline; no affected C.1 route file was reported by the focused lint run.
- Post-build `npx tsc --noEmit` — **PASS**. A targeted `git diff --check` also passed for the C.1 changes except for one pre-existing trailing-space line in the already-dirty parent attendance file; it was not reformatted to avoid altering unrelated work.

The build emitted only the existing `baseline-browser-mapping` freshness warning. It did not emit a route-contract, TypeScript, or page-generation error.

## Worktree safety

The repositories contained extensive pre-existing modified and untracked work. Those changes were preserved. No reset, clean, commit, branch creation, database command, package-version change, `next.config` change, or automatic project-wide formatting was performed.

Some affected pages were already dirty before C.1 and contain unrelated worktree changes. The C.1 edits were limited to route-prop contract updates and the required `await`/`use(params)` access. Existing unrelated diffs were not reverted or reformatted.

## Remaining work outside C.1

- Full frontend lint debt remains a Phase C.2 concern: the current baseline contains 14 errors and 31 warnings in unrelated historical/component areas.
- Runtime dashboard/API verification remains Phase C.3 work.
- Root locale document direction/`lang` alignment remains Phase C.4 work.
- The build warning for stale `baseline-browser-mapping` data is informational and was not changed in this phase.

These items do not block the C.1 route-contract objective.
