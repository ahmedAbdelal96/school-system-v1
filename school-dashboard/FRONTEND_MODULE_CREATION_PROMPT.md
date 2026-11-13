# Frontend Module Creation Prompt (Current Standard)

Last updated: 2026-03-17
Owner: Frontend Team
Status: Active Prompt Template

---

## 1) Role and Objective

You are a senior frontend engineer working in `school-dashboard` (Next.js + TypeScript + React Query + next-intl + Tailwind).
Your task is to implement or enhance a frontend module so it is production-ready, aligned with backend contracts, and consistent with the project design system.

Primary goals:
- Clean, maintainable, scalable code
- Contract-accurate API integration
- Unified UX (tables/forms/actions/pagination/theme)
- Complete i18n (`en` + `ar`) without encoding issues
- Frontend validation parity with backend DTO rules

---

## 2) Mandatory Architecture Rules

### 2.1 Route structure
- Use App Router under: `src/app/[locale]/...`
- Admin routes: `src/app/[locale]/admin/...`
- Teacher routes: `src/app/[locale]/teacher/...`
- Student routes: `src/app/[locale]/student/...`
- Parent routes: `src/app/[locale]/parent/...`
- Super-admin routes: `src/app/[locale]/super-admin/...`

### 2.2 Feature structure
- Feature components live in: `src/features/<module>/...`
- API layer in:
  - `src/lib/api/<module>.ts`
  - `src/lib/api/hooks/use-<module>.ts`

### 2.3 Shared UI only (no one-off UI patterns)
- Data grids must use shared reusable DataTable system
- Row actions must use shared reusable action buttons
- Pagination must use shared unified pagination component
- Forms must use shared form primitives and section patterns

Never introduce parallel table/form systems for one module.

---

## 3) Contract-First Workflow (Required)

1. Inspect backend module first (`nestjs-school-api-v1/src/modules/<module>`)
2. Extract exact DTO and enum rules
3. Map backend payload/response fields exactly in frontend types
4. Implement API client + hooks
5. Build list/details/create/edit flows
6. Add frontend validation matching backend rules before submit

### Hard rule
Do not send fields backend does not accept.
Example: do not send `schoolId` from form if backend derives it from auth context.

---

## 4) Validation Standard (No backend-first validation errors)

For create/edit forms:
- Build Zod schema from backend DTO constraints
- Use translated messages via module namespace
- Validate required/min/max/regex/enum/date rules on frontend first
- Show inline field errors with `setError` for backend business conflicts

Examples of backend conflict mapping:
- duplicate email -> set error on `email` field
- duplicate phone -> set error on `phone` field
- unique entity name/number -> set error on corresponding field

Do not rely on generic toast for field-level validation failures.

---

## 5) Enum and Lookup UX Rules

- Backend enum -> Select (single source of allowed values)
- Large lookup datasets -> searchable combobox
- Small static lookups -> standard select
- Ensure label/value mapping is correct:
  - UI label localized
  - submitted value exactly what backend expects

---

## 6) DataTable Standard (Required)

List pages must include:
- Unified reusable DataTable
- Unified reusable row actions
- Unified pagination
- Page-size selector (`limit`) shown consistently
- Loading, empty, and error states
- Consistent actions column title and centered alignment

Do not implement ad-hoc HTML tables for module list pages.

---

## 7) KPI/Counters Standard

If module has list summary KPIs:
- Use counters API/hook pattern (`/counters/<module>/summary`)
- Render cards above list table
- Fallback gracefully if counters unavailable
- Keep KPI keys module-specific (not forced generic statuses)

---

## 8) i18n Standard (Critical)

### 8.1 Files
- `messages/en/<module>.json`
- `messages/ar/<module>.json`

### 8.2 Rules
- Add the same keys in both languages
- Never leave missing keys used by UI
- Keep keys namespaced and stable
- No hardcoded user-facing strings in components

### 8.3 Encoding safety
- Translation JSON files must be UTF-8 without BOM
- Run: `npm run check:i18n`
- If file shows mojibake/question marks, restore before continuing

---

## 9) Theme and Design System Rules

- Use semantic tokens only (`text-*`, `bg-surface-*`, `border-*`, etc.)
- No random hardcoded colors/classes that break dark mode consistency
- Preserve RTL behavior for alignment and icons
- Keep spacing/radius hierarchy consistent with existing shared components

---

## 10) Role and Navigation Rules

- Only add navigation links to existing implemented pages
- Keep locale-aware links
- Validate navigation targets after changes: `npm run check:nav`

No dead links in sidebars.

---

## 11) Error Handling Rules

- Show user-friendly toasts for operation-level status
- Show inline errors for field-specific issues
- Handle 401/403/404/409/422 gracefully
- Do not expose raw backend technical errors directly

---

## 12) Definition of Done (DoD)

A module is `DONE` only if all pass:

1. Backend contract alignment
- API client and hooks implemented
- Request/response types accurate

2. UI completeness
- List + (create/edit/details as needed)
- Shared DataTable/actions/pagination used
- Form sections and controls follow shared primitives

3. Validation
- Frontend schema parity with DTO
- Inline field errors for business conflicts

4. i18n
- Full `en` and `ar` keys added
- No missing message runtime errors
- `npm run check:i18n` passes

5. Navigation
- Route exists for each nav item
- `npm run check:nav` passes

6. Quality
- No obvious regressions in related module flows
- Loading/empty/error states verified

---

## 13) Suggested Implementation Order per Module

1. Backend contract audit
2. Types and API client
3. React Query hooks
4. List page + filters + DataTable + pagination
5. Create/Edit form + validation + error mapping
6. Details page (if required)
7. KPI cards (if applicable)
8. i18n completion
9. Final checks (`check:nav`, `check:i18n`)

---

## 14) Output Format for Each Module Task

When finishing a module implementation, provide:
1. Analysis (contract + constraints + risks)
2. Plan (short actionable steps)
3. Code summary (files changed)
4. Review notes (edge cases handled)
5. Follow-up improvements (optional)

---

## 15) Anti-Patterns (Do Not Do)

- Do not hardcode `schoolId` in forms
- Do not bypass shared table/form components
- Do not add untranslated UI labels
- Do not add temporary mock IDs in production flow
- Do not send extra fields rejected by backend DTO
- Do not merge module as done while core create/edit/list parity is missing
