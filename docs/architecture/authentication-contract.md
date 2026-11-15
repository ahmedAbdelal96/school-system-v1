# Authentication Contract

## Canonical backend contract

`POST /api/v1/auth/login` returns:

```json
{
  "status": "success",
  "message": "Login successful",
  "user": {
    "id": "user UUID",
    "schoolId": "school UUID or null",
    "roles": ["Admin"],
    "personas": [],
    "activePersona": "",
    "mustChangePassword": false
  },
  "accessToken": "JWT",
  "refreshToken": "JWT",
  "expiresIn": "2h",
  "refreshExpiresIn": "2d"
}
```

The tokens are generated from the server-side authorization snapshot. The
Frontend must not infer permissions or school scope from form input; protected
API requests remain authorized by the JWT and backend guards.

When `mustChangePassword` is true, the dashboard routes the authenticated user
to the temporary-password change screen. The form must send all three fields:
`currentPassword`, `newPassword`, and `confirmPassword`; the backend rejects a
mismatched confirmation before changing the credential.

## Password-change contracts

The dashboard exposes three intentionally separate password workflows:

- `POST /api/v1/auth/force-change-password` is the first-login flow for an
  account with `mustChangePassword=true`. It authenticates the current account,
  requires the current temporary password, and returns a replacement session.
- `PATCH /api/v1/users/me/password` is the ordinary self-service flow. It never
  accepts a target user id, requires the caller's current password plus the
  confirmed new password, increments the account token version, and requires
  the caller to authenticate again. Only the exact `Current password is
  incorrect` response is a recoverable form error in the frontend; a generic
  401 remains an authentication/session failure.
- Administrative reset is a separate privileged operation on
  `POST /api/v1/users/:id/reset-password`. It does not accept a current
  password and must authorize the actual target account, school scope, role,
  lifecycle state, and effective management permission.

The localized `/[locale]/profile` page is the ordinary self-service entry point.
After a successful change the browser clears its local session and redirects to
sign-in, while the previous access token must receive 401 from `/auth/me`.

`POST /api/v1/auth/refresh` returns the refreshed token payload under `data`:

```json
{
  "status": "success",
  "message": "Token refreshed successfully",
  "data": {
    "accessToken": "JWT",
    "refreshToken": "JWT",
    "expiresIn": "2h"
  }
}
```

Consumers should accept the documented `data` envelope for refresh responses.

`GET /api/v1/auth/me` returns `{ "user": <JWT auth context> }`, where the
context uses `id`/`sub`, `schoolId`, `roles`, `personas`, and `activePersona`.

## Frontend session lifecycle

The login Server Action calls the backend contract above, maps the current
authorization context to the UI user shape, and stores the access and refresh
tokens through the existing cookie utility. The refresh Server Action reads
the refresh response envelope before rotating the access token cookie.

The existing cookie policy is preserved: the access-token cookie is available
to the browser API client because current protected requests are direct Axios
calls, while the refresh token remains HTTP-only. No token is placed in
localStorage and no second authentication implementation is introduced.

After login, middleware uses the access-token presence and role cookie for
routing, while `/auth/me` and every protected module request are still
validated by the Backend JWT guards. Logout clears the session cookies and
revokes the refresh token when available.

## Consumption rules

- Do not read `data.tokens` from login responses.
- Do not read `user.name`, `user.email`, or singular `user.role` from the
  Backend login context; email is retained from the submitted credential and
  role is derived from the returned `roles` list for UI display only.
- Do not treat the UI user mapping as an authorization source.
- Keep refresh parsing compatible with the Backend `data` envelope.
- Treat `/auth/me` as the authoritative current authenticated context.

## Verification record

Verified in the local development environment on 2026-08-25:

- A fresh browser session logged in successfully and reached the admin
  dashboard.
- Reloading the dashboard preserved the authenticated session.
- The protected complaints workspace loaded successfully; backend logs showed
  `GET /api/v1/auth/me [200]` and `GET /api/v1/complaints/my [200]`.
- The browser showed no console errors while loading the protected complaints
  workspace. No complaint mutation was performed during this auth verification.
- Backend TypeScript, Auth unit tests, and build passed. Frontend TypeScript,
  focused auth lint, full lint, and production build passed.

The full frontend lint remains warning-only (27 existing warnings, 0 errors),
including image optimization and React Hook Form/React Compiler warnings in
unrelated modules.
