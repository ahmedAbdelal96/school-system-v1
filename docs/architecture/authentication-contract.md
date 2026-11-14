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
