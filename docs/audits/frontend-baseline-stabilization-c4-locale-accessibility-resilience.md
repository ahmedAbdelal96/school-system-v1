# Phase C.4 — Locale, Accessibility & Runtime Resilience Verification

## 1. Executive Summary

Phase C.4 verified the Executive Dashboard on the local development stack. A confirmed document-level locale defect was fixed: the root document now receives the validated route locale and renders matching `lang`/`dir` metadata. Focused keyboard and accessibility checks found meaningful names for visible dashboard controls after adding labels to icon-only header actions. Automated frontend checks remain clean.

The phase is not marked PASS because the available browser harness did not expose request interception and the repository has no focused frontend test harness for simulating an isolated HTTP 500. Partial-failure and full-failure behavior therefore remain explicitly untested.

## 2. C.3 Baseline

C.3 had already established the Executive Dashboard API fix, translated Executive Brief namespace, authenticated school-scoped React Query keys, Arabic/English visual checks, TypeScript, lint, build, navigation, and i18n baselines. C.3 recorded the remaining root-document locale defect and the absence of explicit partial-failure testing.

## 3. Environment

- Frontend: `E:\Web\Projects\full projects\school-system\school-dashboard`
- Backend: local development NestJS API at `http://localhost:8000`
- Database: local development PostgreSQL only; no reset or data mutation performed
- Browser verification origin: `http://localhost:3001`
- Verified routes: `/ar/admin/dashboard` and `/en/admin/dashboard`
- Existing uncommitted work was preserved; no commits, resets, clean, or project-wide formatting were run.

## 4. Document Locale Verification

The root layout is above the dynamic `[locale]` segment and cannot receive that segment's params. The middleware now derives the locale from the validated pathname and forwards it as an internal request header. The root layout reads that header server-side and sets document metadata without a client-side DOM mutation.

The nested locale provider and direction container remain the existing source for translations and subtree direction.

## 5. Arabic/RTL Verification

PASS. On `http://localhost:3001/ar/admin/dashboard`, live DOM inspection returned:

```text
document.documentElement.lang = "ar"
document.documentElement.dir = "rtl"
document.body computed direction = "rtl"
active locale container dir = "rtl"
```

The Arabic dashboard rendered translated navigation, Executive Brief, Management Intelligence, and risk states with no raw dashboard translation keys.

## 6. English/LTR Verification

PASS. On `http://localhost:3001/en/admin/dashboard`, live DOM inspection returned:

```text
document.documentElement.lang = "en"
document.documentElement.dir = "ltr"
document.body computed direction = "ltr"
active locale container dir = "ltr"
```

No hydration warning or locale mismatch was observed after the correction.

## 7. Accessibility Audit

PARTIAL. The focused audit covered the Executive Dashboard shell, header controls, sidebar navigation, quick actions, risk filters, Management Intelligence links, and calendar controls. Visible controls had meaningful accessible names after the header-label fix. Statuses were represented by text as well as color, including `غير متاح`, `مقيّد`, `سليم`, `not configured`, and risk labels.

Dialog-specific behavior was not fully audited because no dashboard-triggered dialog was opened during this pass.

## 8. Keyboard Navigation

PARTIAL. Keyboard-only `Tab` traversal was exercised on the Arabic dashboard. Focus moved through the logo, dashboard navigation, expanded menu controls, and nested links in logical DOM order. `Shift+Tab`, `Enter`, and `Space` were not exhaustively exercised across every dashboard action, so a full PASS is not claimed.

## 9. Focus Management

PARTIAL. A focused navigation link had a visible native outline (`outline-width: 1px`) and a valid on-screen bounding rectangle. No focus trap was observed in the sampled navigation path. Focus entry/return for a modal dialog was not tested because no relevant dialog was opened.

## 10. Accessible Names/Semantics

PASS for the sampled visible dashboard controls. DOM inspection found no visible `button`, `a`, or `[role="button"]` without an accessible name after the changes. Navigation remained links, actions remained buttons, and dashboard headings used semantic heading elements.

The following header controls were corrected with localized accessible names and explicit button types:

- theme toggle;
- language switcher and language options;
- application menu on mobile;
- sidebar toggle localization.

## 11. Runtime Loading State

PASS for the observed normal loading lifecycle. Dashboard cards render skeletons while their data is unavailable and replace them with real values after the API responses resolve. No fabricated zero values were observed during the completed authenticated load. Hard-reload/navigation checks reached the final state without a React hydration error.

## 12. Partial Failure Test

NOT TESTED. The current `cua_repl` browser API did not expose Playwright request interception, and no existing frontend unit/e2e harness was available for a safe one-request HTTP 500 simulation. No backend failure flag, database mutation, or authorization bypass was introduced to manufacture this case.

The current query hooks expose loading/data but do not pass `isError`, an error message, or retry state into the dashboard cards. This remains a runtime-resilience risk and is not claimed as passing.

## 13. Full Failure Test

NOT TESTED. The primary `/dashboard/executive` request was not intentionally failed. Source inspection confirms there is no dedicated page-level dashboard error state; cards can remain as loading/empty placeholders when data is absent. Per the phase rule, no new page-level error policy was invented without a safe test harness and product approval.

## 14. Empty State

PASS for naturally empty Management Intelligence data observed in the authenticated dashboard. Localized text distinguished no open complaints, unavailable attendance, and an unconfigured complaint SLA from healthy metrics. No raw translation key was visible. A synthetic whole-dashboard empty response was not created.

## 15. Restricted State

NOT TESTED with a dedicated restricted account. The authenticated dashboard visibly rendered localized `مقيّد` indicators for restricted Management Intelligence domains, but a separate restricted-role session was not established in this pass. No permission or API contract was changed.

## 16. Stale Data / Tenant Context

PASS based on the C.3 authenticated school-switch evidence and current source inspection. Executive and operational-intelligence query keys include the authenticated user/school scope, and queries are disabled until that scope is available. C.3 verified that switching from the Nile school context to the Giza context rendered Giza school data without the previous school's values. No regression was introduced in C.4.

## 17. Management Intelligence Regression

PASS. The card remained visible in the permitted authenticated dashboard. Live Arabic evidence showed distinct localized states for unavailable, healthy, needs-follow-up, restricted, and not-configured indicators. Existing drill-down links remained present and tenant-scoped.

## 18. Console/Network Findings

- Canonical `localhost:3001` browser session: no current console errors were captured; only existing Next image optimization/LCP warnings were present.
- Historical errors from an earlier `127.0.0.1:3000` session were excluded from the canonical evidence because that origin was a separate development session and had an initial backend-unavailable attempt.
- Backend local runtime started successfully on `http://localhost:8000` and connected to the development PostgreSQL database.
- No raw dashboard translation keys were found in the live Arabic dashboard text.

## 19. Production Changes

Exact C.4 production files changed:

- `school-dashboard/src/app/layout.tsx` — derive document locale from the server request header instead of unavailable root-layout params.
- `school-dashboard/src/proxy.ts` — forward the validated pathname locale to the root layout through an internal request header.
- `school-dashboard/src/components/common/ThemeToggleButton.tsx` — localized accessible label and explicit button type.
- `school-dashboard/src/components/common/LanguageSwitcher.tsx` — accessible labels, expanded state, and explicit button types.
- `school-dashboard/src/layout/AppHeader.tsx` — localized sidebar/application-menu labels and explicit mobile button type.

No backend, database, dashboard business metric, permission, or authorization behavior was changed.

## 20. Automated Verification

| Check | Result |
|---|---|
| Full ESLint | PASS — 0 errors, 29 pre-existing warnings |
| TypeScript | PASS |
| Production Build | PASS |
| Navigation | PASS |
| i18n | PASS |

Focused ESLint for all C.4 files: PASS. The production build compiled, type-checked, generated 285 static pages, and finalized successfully.

## 21. Evidence

- Live DOM values for Arabic and English `document.documentElement.lang`, `dir`, body direction, and locale-container direction.
- Accessibility tree for authenticated Arabic and English Executive Dashboard.
- Keyboard `Tab` traversal through dashboard navigation and visible focus outline inspection.
- DOM scan showing zero unnamed visible dashboard buttons/links after the fix.
- Authenticated Arabic dashboard with Executive Brief, Management Intelligence, risk center, financial/academic cards, and calendar rendered.
- Canonical browser console filtered to `localhost:3001`: warnings only, no current errors.
- Automated lint, TypeScript, navigation, i18n, and production build results.

No screenshot file was persisted by the browser harness in this phase.

## 22. Remaining Issues

### Confirmed defects

- Fixed: root document used Arabic metadata on the English route.
- Fixed: selected icon-only/header controls lacked localized accessible names.
- Unresolved resilience risk: dashboard query errors are not surfaced as truthful per-domain unavailable/error states.

### Baseline warnings

- Full ESLint remains at 0 errors and 29 existing warnings, primarily image optimization, React Hook Form/React Compiler compatibility, and dependency-array warnings outside C.4 scope.
- Browser development warnings include existing logo image sizing/LCP recommendations.

### Tooling limitations

- No safe request-interception capability was available through the active browser harness.
- No existing focused frontend test harness was found for isolated dashboard HTTP-failure simulation.
- Dedicated restricted-role and dialog focus-return verification were not completed.

### C.5 work

- Add a focused dashboard test seam or existing Playwright interception path for partial and full failure tests.
- Define and implement truthful per-domain/page-level retry and unavailable states only after product agreement.
- Complete responsive viewport and dialog focus testing with an approved browser test harness.

## 23. C.5 Follow-up

Before declaring a fully clean resilience baseline, add automated coverage for one non-critical request failure and the primary Executive Dashboard failure. The tests must assert no stale success data, no fabricated zeros, clear unavailable/error text, and bounded retry behavior while preserving unaffected domains.

## 24. Final Decision

NEEDS FURTHER INVESTIGATION

## C.4 Correction & Closure Pass

### 1. Partial failure methodology

Used a fresh Playwright browser context authenticated through the normal Arabic sign-in form. One request was intercepted at the browser boundary only:

```text
GET /api/v1/academic-calendar -> HTTP 500
```

The Executive Dashboard and its primary Executive request were not intercepted for this scenario.

### 2. Partial failure result

PASS after a focused correction. The dashboard remained usable, Executive and Management Intelligence data remained visible, and the calendar rendered a truthful localized unavailable state with a retry button. The retry was exercised after removing the interception and the calendar recovered with HTTP 200. No stale calendar data, fabricated calendar success, React crash, or infinite retry loop was observed. The intercepted 500 console messages were classified as intentional test evidence.

### 3. Full failure methodology

Using a separate fresh authenticated browser context, intercepted only:

```text
GET /api/v1/dashboard/executive -> HTTP 500
```

The interception was removed after the failure state was verified, then the visible retry action was exercised.

### 4. Full failure result

PASS after a focused correction. The page showed a localized dashboard-unavailable state with a retry action. Executive metrics, financial values, fallback school/year values, and the nominal-success message were not rendered while the primary request was failing. Retry recovered the dashboard with HTTP 200. No React crash or hydration error was observed in this corrected failure run.

### 5. Restricted-role result

NOT TESTED in this correction pass. No temporary account or permission was created. Existing C.3 evidence remains the only restricted-role evidence: the seeded Teacher account was authenticated through the UI and routed to the teacher workspace, while Management Intelligence permission states remained masked. A fresh dedicated read-only dashboard account was not established for this pass.

### 6. Keyboard audit

PARTIAL. The live Arabic dashboard was tested with keyboard actions:

- Tab traversal reached the dashboard link groups, expandable navigation buttons, and nested navigation links in logical order.
- Enter opened the mobile application controls and language/notification menus.
- Space activated the theme toggle and the original theme was restored.
- Escape closed the language and notification menus.
- Focus remained visible and returned to the triggering menu button after dismissal.

The full set of all action buttons and every responsive viewport was not exhaustively traversed.

### 7. Focus management

PASS for the tested dropdown interactions. Visible focus was retained on the trigger after Escape closed both language and notification menus. The dashboard contains no dialog or modal in the tested route.

### 8. Accessible status verification

PASS for observed states. Healthy, attention, restricted, unavailable, not configured, loading, error, and empty states use visible text in addition to color. The controlled error states expose `role="alert"`, localized text, and a keyboard-accessible retry button. No raw dashboard translation keys were present in Arabic or English.

### 9. Arabic/English verification

PASS. Live DOM checks returned:

```text
Arabic: lang="ar", dir="rtl", body direction="rtl"
English: lang="en", dir="ltr", body direction="ltr"
```

The Arabic dashboard contained localized Management Intelligence text and no `dashboard.*`, `executive.*`, or `brief.*` keys. The English route rendered with LTR direction.

### 10. Console/network findings

- Partial test: the academic-calendar request returned controlled HTTP 500, followed by successful HTTP 200 after retry.
- Full test: the dashboard/executive request returned controlled HTTP 500, followed by HTTP 200 after retry.
- Controlled API error logs were expected test output, not application defects.
- No React runtime crash or hydration error was observed in the corrected failure runs.
- Existing development image/LCP and baseline lint warnings remain unrelated to C.4.

### 11. Production changes

Only confirmed C.4 defects were corrected:

- `school-dashboard/src/features/dashboard/components/CalendarWidget.tsx` — truthful secondary calendar error state and retry.
- `school-dashboard/src/features/dashboard/components/DashboardPage.tsx` — primary Executive failure gate and retry wiring.
- `school-dashboard/src/features/dashboard/components/DashboardFailureState.tsx` — localized page-level failure state.
- `school-dashboard/messages/ar/dashboard.json` — Arabic failure messages.
- `school-dashboard/messages/en/dashboard.json` — English failure messages.
- `school-dashboard/src/components/common/LanguageSwitcher.tsx` — Escape dismissal for the language menu.
- `school-dashboard/src/components/ui/dropdown/Dropdown.tsx` — Escape dismissal for the notification dropdown family.

No backend, database, authentication, authorization, tenant, or Management Intelligence semantics were changed.

### 12. Automated verification

| Check | Result |
|---|---|
| Focused ESLint | PASS |
| Full ESLint | PASS — 0 errors / 29 existing warnings |
| TypeScript | PASS |
| Production Build | PASS |
| Navigation | PASS |
| i18n | PASS |

The production build compiled successfully, type-checked, generated 285 static pages, and produced `.next/BUILD_ID`.

### 13. Cleanup

PASS. No database reset, seed change, permanent failure flag, temporary account, permission grant, or source test harness was created. Browser request interceptions were scoped to the temporary Playwright contexts and removed before closing them. Existing local development services were preserved.

### 14. Remaining issues

- Confirmed defects: none remaining from the tested partial/full failure and dropdown Escape scenarios.
- Baseline warnings: 29 existing ESLint warnings, with 0 errors; primarily image optimization, React Hook Form/React Compiler compatibility, and dependency-array warnings outside C.4.
- Tooling limitations: a dedicated restricted-role dashboard account and exhaustive all-viewport keyboard traversal were not completed. No dashboard dialog exists in the tested route, so dialog focus is N/A.
- C.5 work: add durable Playwright coverage for controlled dashboard failures, restricted-role access, responsive keyboard traversal, and future dashboard dialogs if introduced.

### 15. Final decision

NEEDS FURTHER INVESTIGATION

## Final C.4 Closure Verification

### Final Status

BLOCKED. This verification pass made no production changes. The restricted-role and authenticated keyboard closure checks could not be completed because a fresh normal login did not establish a browser session.

### Restricted Role

NOT TESTED. The seeded Teacher account exists in the development database, is active, and has the `Teacher` role with no direct user permissions. A fresh browser login request reached the backend and updated the account's `lastLogin`, but the browser remained on `/ar/signin`; `/api/v1/auth/me` returned HTTP 401 in the same fresh browser context. No token was injected and no authorization was bypassed.

### Authorization

FAIL for closure verification, because the required authenticated restricted-role authorization result was not established. Anonymous access to `/api/v1/auth/me`, `/api/v1/dashboard/executive`, and `/api/v1/dashboard/intelligence` was rejected with HTTP 401.

### Financial / Confidential Data Protection

FAIL for closure verification. Anonymous requests were rejected and exposed no financial values, but restricted-role access to the authenticated dashboard could not be verified.

### Arabic Restricted State

NOT TESTED. No authenticated restricted-role state was available.

### English Restricted State

NOT TESTED. No authenticated restricted-role state was available.

### Keyboard Navigation

PARTIAL. Existing authenticated C.4 evidence verifies dashboard Tab traversal, visible focus, Enter on navigation/menu controls, Space on the theme toggle, and Escape dismissal for language and notification menus. A fresh authenticated session was unavailable for a complete repeat of all visible controls and retry-state actions.

### Tab Order

PASS for the sampled authenticated Arabic dashboard traversal. The sequence reached dashboard navigation, expandable groups, and nested links with visible focus and valid geometry. Exhaustive responsive traversal remains unverified.

### Enter / Space

PASS for the sampled authenticated controls: Enter opened the application/language/notification controls and Space toggled the theme, which was restored. Mutation actions were not activated to avoid changing development data.

### Escape

PASS for the sampled authenticated language and notification menus. Escape closed each menu and returned focus to its trigger.

### Focus Management

PASS for the tested dropdowns. No dashboard dialog was present, so dialog focus-return behavior was not applicable.

### Error/Retry Keyboard Access

NOT TESTED in this final pass. The retry buttons were verified by pointer/programmatic activation in the prior correction pass, but a fresh authenticated keyboard activation could not be completed because login did not persist.

### Tenant / Stale Data

NOT TESTED for the restricted role. The anonymous API checks returned 401 and therefore did not provide a tenant-scoped data response to inspect.

### Management Intelligence Regression

PASS for the previously authenticated C.4 correction evidence: healthy Executive Dashboard and Management Intelligence rendering remained available, and controlled primary/secondary failures did not show stale metrics, fabricated financial values, or nominal-success fallback content. No business or authorization code changed in this final pass.

### Automated Verification

| Check | Result |
|---|---|
| Full ESLint | PASS — 0 errors, 29 existing warnings |
| TypeScript | PASS |
| Production Build | PASS — 285 static pages generated |
| Navigation | PASS |
| i18n | PASS |

### Production Changes

None in this final closure pass. No backend, frontend, database, authentication, authorization, or business behavior was changed.

### Evidence

- Development database identity was verified from the backend `.env`: `NODE_ENV=development`, host `localhost`, database `smart_school_system`.
- Read-only database inspection confirmed the seeded Teacher account is active, belongs to the Nile Buds Cairo school, and has role `Teacher`.
- A fresh normal browser login was attempted without token injection. Backend `lastLogin` changed, but the browser remained on `/ar/signin` and `/api/v1/auth/me` returned HTTP 401 from that context.
- Direct backend login response inspection confirmed the current login contract returns `accessToken`, `refreshToken`, and `user` at the response root. This is recorded as an authentication-session blocker for follow-up; it was not changed in C.4.
- Prior authenticated C.4 evidence covers Arabic/English direction, sampled keyboard traversal, menu Escape behavior, theme Space behavior, controlled partial/full failure states, retry recovery, and Management Intelligence regression.

No screenshots were persisted by the browser harness.

### Cleanup

PASS. No database reset, test-account creation, permission grant, token injection, source change, or permanent browser interception was performed. Temporary Playwright contexts were closed.

### Remaining Issues

- Fresh authenticated browser session persistence must be fixed or independently verified before restricted-role closure. The backend accepted the login, but the browser did not become authenticated.
- Complete keyboard closure still needs authenticated verification of the retry button and exhaustive responsive traversal.
- The 29 full-lint warnings remain documented baseline warnings with zero errors.

### Final Decision

BLOCKED

## C.4.1 Authentication Session Persistence Correction

The authentication/session blocker described above was investigated and resolved in the separate Phase C.4.1 pass.

- Fresh normal login reached `/ar/admin/dashboard` and created the expected access, HTTP-only refresh, user-data, and role cookies.
- `/api/v1/auth/me` returned HTTP 200 with the authenticated Admin role and the Nile Buds Cairo school context.
- Executive Dashboard and Management Intelligence requests returned HTTP 200 with an Authorization header.
- The visible logout flow now uses the existing same-origin `/api/auth/logout` route, which clears the complete Server Action cookie session.
- After logout, all `school_*` cookies were removed and `/api/v1/auth/me` returned HTTP 401.
- A fresh re-login established a new valid session.

The minimal production correction was limited to `school-dashboard/src/lib/api/hooks/use-auth.ts`. The remaining C.4 closure blockers are now restricted-role authorization verification and complete authenticated keyboard closure evidence, not normal authentication persistence.

Detailed evidence is recorded in:

- `docs/audits/frontend-baseline-stabilization-c4-auth-session.md`

## C.4 Restricted Role & Final Keyboard Closure

## Final Status

BLOCKED. Fresh authentication and the required keyboard retry checks pass, but the restricted Teacher role can open `/admin/*` routes directly. The frontend renders the school-admin navigation and the finance workspace before protected API calls reject the Teacher with HTTP 403. This violates the restricted-role dashboard/access policy and requires a later focused middleware/route-guard correction.

## Restricted Role

FAIL. A fresh seeded Teacher login through the normal browser form succeeded and routed to the Teacher workspace. A direct visit to `/ar/admin/dashboard` still rendered the complete administration navigation, including finance, reports, settings, student, and management actions. A direct visit to `/ar/admin/fees-finance` also rendered the finance shell and action controls before the data request failed.

## Authentication

PASS. Fresh normal browser login succeeded without token injection or bypass. The backend development process was running locally on port 8000 and the dashboard verification ran on port 3001 because port 3000 was occupied by an unrelated local application that returned a 404 for the School Dashboard route.

## /auth/me

PASS. The authenticated Teacher session returned HTTP 200 with role `Teacher`.

## School Context

PASS. The authenticated Teacher session returned the expected school context `8f9f075b-23a7-41dd-a0e5-7c0aa63e0876`.

## Management Intelligence Authorization

PASS. `/api/v1/dashboard/intelligence` returned HTTP 200 for the Teacher with role masking applied. Finance risks, revenue opportunities, and finance signals were absent; the financial brief was restricted and the management financial indicator had no exposed value or action URL.

## Financial / Confidential Data Protection

PASS for API data protection, with a UI-access risk. Teacher dashboard financial values were masked and the direct finance request returned HTTP 403 with the required-role message. FAIL remains for route-level presentation because the finance workspace and controls are visible before the 403 state.

## API Authorization

PASS. The restricted finance API rejected the Teacher with HTTP 403. Management Intelligence remained a permitted masked read rather than exposing confidential values.

## Tenant Isolation

NOT TESTED as a cross-school challenge in this browser pass. The session carried one verified school context and no cross-school mutation or impersonation was attempted.

## Arabic / RTL

PASS. Fresh Arabic verification rendered `lang="ar"` and RTL direction. Teacher navigation and masked/restricted messaging were localized.

## English / LTR

PASS. Fresh English verification rendered `lang="en"` and LTR direction. The dashboard and restricted financial wording rendered without raw translation keys.

## Keyboard Audit

PARTIAL. The authenticated Teacher workspace completed a logical Tab trace through navigation groups, nested links, header controls, and the page action. Shift+Tab returned to the preceding control. The admin-route leakage means the restricted-role keyboard surface is not acceptable for closure even though the tested controls are reachable.

## Tab

PASS for the sampled Teacher workspace and retry states. Focus moved through visible controls and the retry button was reached without pointer use.

## Shift+Tab

PASS for the sampled reverse traversal; focus returned from the page action to the preceding application control.

## Enter

PASS. Enter activated the tested safe menu control and both partial/full failure retry buttons.

## Space

PASS for the existing theme-toggle evidence. No mutation or financial action was activated.

## Escape

PASS for the existing language and notification menu dismissal evidence.

## Focus

PASS for the tested dropdowns and retry controls. Focus was visible and keyboard activation reached the retry action.

## Keyboard Trap

NONE observed in the sampled Teacher workspace and retry flows.

## Retry Keyboard Access

PASS. In two fresh authenticated Playwright contexts, the visible Arabic `حاول مرة أخرى` button was reached using Tab only and activated with Enter after removing the browser interception.

## Partial Failure Recovery

PASS. Four controlled HTTP 500 responses for `/api/v1/academic-calendar` produced the localized unavailable state with no stale calendar success. Keyboard retry produced a subsequent HTTP 200 and removed the error state.

## Full Failure Recovery

PASS. Three controlled HTTP 500 responses for `/api/v1/dashboard/executive` produced the page-level failure state without executive financial values. Keyboard retry produced a subsequent HTTP 200 and removed the failure state.

## Management Intelligence Regression

PASS. The case-insensitive Teacher role masking correction remained effective after backend rebuild/restart. The focused backend suite passed and browser responses remained masked.

## Automated Verification

| Check | Result |
|---|---|
| Full ESLint | PASS — 0 errors / 29 existing warnings |
| TypeScript | PASS |
| Production Build | PASS — 285 static pages generated |
| Navigation | PASS |
| i18n | PASS |
| Backend operational-intelligence focused tests | PASS — 6 tests |
| Backend production build | PASS |

## Production Changes

No production changes were made during this final browser-only closure pass. The already-present C.4.1 authentication correction and the focused backend Teacher-role masking correction were verified; the route-guard defect was intentionally not changed because this pass explicitly prohibits feature, architecture, and refactoring changes.

## Evidence

- Fresh seeded Teacher authentication through the normal browser form.
- `/auth/me` HTTP 200 with `Teacher` role and school context.
- Arabic and English direction checks.
- Teacher Management Intelligence response with financial masking.
- Direct Teacher finance workspace showing the shell, followed by a protected API HTTP 403.
- Partial retry trace: `[500, 500, 500, 500, 200]`.
- Full retry trace: `[500, 500, 500, 200]`.
- Both retry buttons reached by Tab and activated with Enter after interception removal.
- No screenshots were persisted.

## Cleanup

PASS. Browser request interceptions were removed before each retry; isolated browser contexts were closed; no database reset, seed change, permission grant, token injection, or business mutation was performed. Existing local development services and unrelated worktree changes were preserved.

## Remaining Issues

- The middleware `isAdminAppRoute` branch does not deny ordinary restricted roles such as `Teacher`; it only handles platform-role exclusions. A Teacher can therefore render `/admin/dashboard` and `/admin/fees-finance` directly even though backend APIs enforce 403.
- The visible finance workspace exposes action controls before the API denial state. This is a route/UI authorization leak, not a backend data leak, but it fails the restricted-role closure criterion.
- Cross-school tenant isolation was not actively challenged in this browser pass.
- Existing documented full-lint warnings remain at 29 with zero errors.

## Final Decision

BLOCKED. Authentication, masked Management Intelligence, API financial authorization, Arabic/English direction, and keyboard retry recovery pass. Restricted-role route access does not pass because `/admin/*` is directly renderable by a Teacher.

## C.4.2 — Restricted Admin Route Protection

### Root Cause

The existing proxy treated `/admin/*` as a special case that only redirected `Superadmin` and `ITSupport`. It did not run the normal role route-access policy for ordinary restricted roles. As a result, a Teacher could render the admin layout and finance page before the backend rejected protected API calls with HTTP 403.

### Existing Authorization Architecture

The canonical frontend route boundary is `school-dashboard/src/proxy.ts`. It derives the authenticated user from the existing auth cookies/JWT context, applies the existing `ROLE_ROUTE_ACCESS` policy, and uses the existing `getRedirectByRole` destinations. The admin layout and `DynamicSidebar` consume the same role-based navigation model; no new client-side permission system was introduced. Backend guards remain authoritative.

### Route Protection Decision

The `/admin/*` branch now applies `hasRouteAccess(user.role, pathname)` to restricted roles. Platform roles continue to be redirected to their separate workspace. A restricted role that does not have the existing `/admin` route permission is redirected to its existing role workspace before the admin shell can render. The `ITSchool` entry was aligned with its existing redirect/navigation behavior by explicitly allowing `/admin`.

### Protected Routes Tested

Direct navigation was tested for:

- `/ar/admin/dashboard`
- `/ar/admin/fees-finance`
- `/en/admin/dashboard`
- `/en/admin/fees-finance`

Browser refresh on the redirected Teacher workspace also remained in the Teacher workspace. No `/admin/*` links were present in the rendered Teacher navigation.

### Teacher Results

PASS. A fresh normal seeded Teacher login reached the Teacher workspace. Arabic and English direct requests to the dashboard and finance routes ended at the existing Teacher homework workspace. The admin shell, finance controls, financial amounts, and admin navigation were not rendered. The browser screenshot captured after the protected route request showed the Teacher homework workspace, not the admin or finance shell.

### Admin Results

PASS. A fresh normal seeded Admin login remained on `/en/admin/dashboard`; `/ar/admin/dashboard` also rendered the executive admin dashboard. `/ar/admin/fees-finance` rendered the authorized finance workspace with the existing invoice data and controls. The Admin navigation retained the finance links in both locales.

### Finance Protection

PASS. Teacher navigation contains no finance link, and direct access to `/admin/fees-finance` is redirected before the finance page renders. The backend finance authorization remains unchanged. The previously captured authenticated Teacher finance request continued to return HTTP 403; the focused backend authorization suites also remained passing.

### Backend 403 Verification

PASS based on the existing authenticated Teacher finance API evidence from C.4 and unchanged backend code: the protected finance request returned HTTP 403. The current change is frontend routing only; it does not bypass or replace the backend guard.

### Arabic / RTL

PASS. Teacher requests for both Arabic protected routes redirected to `/ar/teacher/homework`; the authenticated Arabic workspace rendered Arabic/RTL UI. Admin Arabic dashboard and finance routes remained available.

### English / LTR

PASS. Teacher requests for both English protected routes redirected to `/en/teacher/homework`; the authenticated English workspace rendered English/LTR UI. Admin English dashboard remained available.

### Stale Session / Cache Verification

PASS. The browser sequence logged in as Admin, verified the Admin dashboard, logged out through the normal UI, logged in as Teacher, and then requested `/en/admin/dashboard`. The result was the Teacher workspace with no previous Admin navigation or executive/finance content. No token injection or client-side role override was used.

### Keyboard Regression

PASS for the focused regression. After the protected redirect, Tab traversal remained usable and reached the Teacher attendance link with visible focus. The rendered Teacher accessibility tree contained only Teacher-workspace links; no unauthorized admin or finance controls were keyboard reachable. Existing C.4 keyboard/retry checks remain passing.

### Automated Verification

| Check | Result |
|---|---|
| Frontend ESLint | PASS — 0 errors / 29 existing warnings |
| Frontend TypeScript | PASS |
| Frontend production build | PASS — 285 pages generated; Proxy included |
| Navigation check | PASS |
| i18n check | PASS |
| Backend auth/authorization and intelligence focused tests | PASS — 6 suites / 52 tests |
| Backend production build | PASS — previously verified; backend source unchanged in C.4.2 |

### Cleanup

PASS. No database reset, data mutation, permission change, token injection, or destructive Git operation was performed. Browser sessions used seeded development accounts only. The local School Dashboard remained on port 3001 because port 3000 belongs to an unrelated local application.

### Remaining Issues

- The full lint command still reports 29 pre-existing warnings with zero errors; they are unrelated to this route-protection correction.
- Cross-school challenge testing was not expanded because the focused correction does not alter tenant resolution or backend scope enforcement. The authenticated Teacher school context remained server-derived and unchanged.

### Final Decision

PASS. Restricted admin and finance routes are blocked before protected UI renders, authorized Admin access remains functional, backend 403 defense-in-depth remains intact, identity-switch stale UI was not observed, and the required automated checks pass.
