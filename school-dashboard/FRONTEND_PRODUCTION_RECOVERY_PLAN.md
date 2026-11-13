# Frontend Production Recovery Plan

Last updated: 2026-03-05
Owner: Frontend Team
Status: In Progress

## 1) Objective

Recover `school-dashboard` into a production-ready frontend that:
- Builds reliably in CI/CD
- Matches backend module contracts
- Enforces role-based navigation and route access
- Uses consistent UI primitives and import conventions
- Supports scalable feature delivery for missing modules

## 2) Current Reality (Baseline)

- `npm run build`: failing (critical)
- `npm run lint`: failing (critical)
- Role navigation contains many broken route targets
- Backend/Frontend module parity is incomplete
- Some pages still depend on mock IDs/placeholders

## 3) Phase Plan

## Phase F0 - Stabilization (Immediate)
- [ ] Fix syntax/runtime blockers that prevent build
- [ ] Add compatibility layer for inconsistent `@/components/ui/*` imports
- [ ] Restore missing exports/hooks required by active pages
- [ ] Remove/patch missing module imports causing compile breaks

Acceptance:
- [ ] `npm run build` passes
- [ ] No module-not-found / parse errors

## Phase F1 - Navigation & Route Integrity
- [x] Normalize admin/super-admin sidebar path resolution and remove dead links
- [ ] Audit and normalize all role navigation paths
- [ ] Ensure every nav target has a corresponding route
- [ ] Remove dead links and hidden unfinished routes from production menus

Acceptance:
- [ ] 0 broken links in role sidebars (admin/teacher/parent/student)

## Phase F2 - Module Parity with Backend
- [ ] Implement missing frontend API modules for backend-complete services
- [ ] Implement missing screens for high-priority school operations
- [ ] Replace mock IDs/placeholders with auth/context-driven values

Acceptance:
- [ ] P0/P1 module parity achieved for operational workflows

## Phase F3 - Quality & Operability
- [ ] Resolve lint errors and critical warnings
- [ ] Add targeted unit/component/integration tests
- [ ] Add error boundaries/loading states consistency
- [ ] Add performance checks (bundle, render hotspots)

Acceptance:
- [ ] `build + lint + tests` pass in CI

## 4) Work Log

| ID | Task | Status | Started | Completed | Notes |
|---|---|---|---|---|---|
| FE-001 | Start F0 build stabilization | [x] | 2026-03-05 | 2026-03-05 | Build-blocking module-not-found/export errors collapsed from 293 -> 0 compile errors. |
| FE-002 | UI compatibility layer hardening | [x] | 2026-03-05 | 2026-03-05 | Added compatibility exports/wrappers for `card`, `dropdown`, `button`, `badge`, `table`, `data-table`, `alert`, role guard, and missing hook aliases. |
| FE-003 | Legacy import contract recovery | [x] | 2026-03-05 | 2026-03-05 | Restored missing aliases: `use-me`, `useClassesList`, `useSubjectsList`, `useStudentsList`, `useTeachers`, `useMyChildren`; fixed malformed `CalendarSidebar`. |
| FE-004 | Build pipeline status checkpoint | [/] | 2026-03-05 |  | Current state: Next compile passes, remaining blockers are TypeScript data-shape mismatches (AxiosResponse vs entity/list) across selected feature pages. |
| FE-005 | F1 slice: sidebar route integrity (admin/super-admin) | [x] | 2026-03-05 | 2026-03-05 | Added shared path resolver to prevent double-prefix links, reduced admin/super-admin menus to implemented routes only, and added `npm run check:nav` validation script to fail on broken configured links. |

Status legend:
- `[ ]` Not started
- `[/]` In progress
- `[x]` Done
- `[!]` Blocked
