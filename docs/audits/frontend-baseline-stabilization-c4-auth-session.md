# Phase C.4.1 — Authentication Session Persistence Investigation

## Final Status

PASS for the authentication/session blocker. The normal application login now establishes a usable session in a fresh browser context, protected requests carry the access token, logout clears the complete frontend session, and a fresh re-login succeeds.

This phase did not perform the restricted-role closure audit. That remains part of Phase C.4 final verification.

## Initial Reproduction

The earlier five-second browser observation was timing-sensitive: the backend accepted the login, but the browser had not completed the Server Action navigation yet. A fresh browser context with a bounded 25-second navigation wait reached `/ar/admin/dashboard` and created the expected session cookies.

The reproducible defect was found during logout verification. The dashboard logout control used the client Axios logout mutation, while the active login flow stores the canonical session through the Next.js Server Action cookies. Before the fix, logout removed the client-readable access/role state but left the HTTP-only refresh token and user-data cookie in the browser.

## Login Response Contract

The Backend login response is root-level:

```text
status
message
accessToken
refreshToken
expiresIn
refreshExpiresIn
user
```

The existing `loginAction` already consumes this contract and stores the session through `setAuthCookies`. No Backend contract change was required.

## Exact Root Cause

The active UI login path is:

```text
LoginForm
  -> lib/auth/context.tsx
  -> loginAction
  -> setAuthCookies
  -> school_access_token, school_refresh_token, school_user_data, school_user_role
```

The header logout path was using a different cleanup mechanism:

```text
UserDropdown
  -> useLogout in lib/api/hooks/use-auth.ts
  -> client authApi.logout(refreshToken)
  -> tokenManager.clearAll()
```

The refresh token is intentionally HTTP-only, so the client token manager could not read it and could not clear the Server Action cookies. The existing same-origin route `/api/auth/logout` already reads the HTTP-only refresh token, invalidates it server-side, and calls `clearAuthCookies`, but the UI logout mutation was not using that route.

## Minimal Correction

Changed only:

- `school-dashboard/src/lib/api/hooks/use-auth.ts`

The `useLogout` mutation now POSTs to `/api/auth/logout` with `credentials: include`. The existing client token cleanup and localized redirect remain in place as a second local-state cleanup step.

No parallel token store, auth bypass, backend contract change, permission change, tenant change, or new refresh mechanism was introduced.

## Authentication Verification

Fresh Playwright browser context, normal UI login, no injected token:

| Check | Result |
|---|---|
| Login leaves `/ar/signin` | PASS — `/ar/admin/dashboard` |
| Access/session cookies created | PASS — access, HTTP-only refresh, user data, and role cookies |
| `/api/v1/auth/me` | PASS — HTTP 200 |
| Authorization header on `/auth/me` | PASS — present |
| Authenticated role | PASS — `Admin` |
| Authenticated school context | PASS — Nile Buds Cairo school ID returned by `/auth/me` |
| `/api/v1/dashboard/executive` | PASS — HTTP 200 |
| `/api/v1/dashboard/intelligence` | PASS — HTTP 200 |
| Logout through visible UI | PASS |
| Cookies after logout | PASS — all `school_*` session cookies removed |
| `/api/v1/auth/me` after logout | PASS — HTTP 401 |
| Fresh re-login | PASS — `/ar/admin/dashboard` and new session cookies |

The authenticated dashboard responses were observed with the expected school context and no cross-school selection supplied by the browser.

## Files Inspected

- `school-dashboard/src/features/auth/components/LoginForm.tsx`
- `school-dashboard/src/lib/auth/context.tsx`
- `school-dashboard/src/lib/auth/actions.ts`
- `school-dashboard/src/lib/auth/server.ts`
- `school-dashboard/src/lib/auth/constants.ts`
- `school-dashboard/src/lib/api/http-client.ts`
- `school-dashboard/src/lib/api/hooks/use-auth.ts`
- `school-dashboard/src/components/header/UserDropdown.tsx`
- `school-dashboard/src/app/api/auth/logout/route.ts`
- `school-dashboard/src/app/api/auth/refresh/route.ts`
- `school-dashboard/src/app/[locale]/layout.tsx`
- Backend auth controller/service, JWT guard/strategy, and `/auth/me` path

## Security

- No auth guard was bypassed.
- No token was injected into browser storage or headers.
- No credential was hardcoded into production code.
- No protected endpoint was made public.
- No permission or tenant authorization rule was changed.
- Refresh token handling remains HTTP-only.
- Logout now clears the canonical Server Action session cookies instead of relying only on client-readable cookies.

## Automated Verification

| Check | Result |
|---|---|
| Focused ESLint for changed file | PASS |
| Full ESLint | PASS — 0 errors, 29 existing warnings |
| TypeScript | PASS |
| Production build | PASS — 285 static pages generated |
| Navigation | PASS |
| i18n | PASS |
| Existing automated auth suite | No dedicated frontend auth suite found |

The 29 ESLint warnings are existing image, React Hook Form/React Compiler, and dependency-array warnings outside this correction.

## Regression

| Area | Result |
|---|---|
| Dashboard authentication | PASS |
| Executive Dashboard | PASS |
| Management Intelligence | PASS |
| Arabic route | PASS |
| English route | PASS — fresh login reached `/en/admin/dashboard`, `lang="en"`, `dir="ltr"`, and protected Dashboard requests returned HTTP 200 |
| Logout | PASS |
| Fresh re-login | PASS |
| Complaints and finance behavior | Not changed or retested in this phase |

## Remaining C.4 Blockers

The authentication/session blocker is resolved. Phase C.4 still requires its separate restricted-role authorization verification and complete authenticated keyboard closure evidence before the overall C.4 status can become PASS.

## Cleanup

PASS. No database reset, temporary account, permission grant, token injection, permanent interception, or backend source change was performed. Browser contexts were closed after verification.
