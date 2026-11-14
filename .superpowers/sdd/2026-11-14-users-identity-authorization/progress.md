# SDD ledger — plan: docs/superpowers/plans/2026-11-14-users-identity-authorization.md

## Verified implementation evidence

- Baseline exploit reproduced before the fix: authenticated Teacher could PATCH another user with `roleId`, `schoolId`, and `status`, receiving 200 and persisting the escalation.
- Central policy now separates safe self profile/avatar changes from role, permission, status, password, delete, restore, and read commands; target role hierarchy, school boundary, and effective permission are enforced.
- `UpdateUserDto` is an explicit profile allowlist. Privileged fields require dedicated endpoints/DTOs.
- New user-management permission defaults use `isRoleDefault`; explicit decisions override defaults in auth snapshots and are preserved through role synchronization.
- Unit/policy evidence: 15/15 focused tests passed; backend typecheck and build passed.
- Real HTTP/PostgreSQL evidence: 6/6 identity tests passed against guarded disposable `smart_school_system_test`; 12/12 real endpoint authorization matrix tests and 6/6 generic authorization matrix tests passed.
- Frontend typecheck passed; password API consumer now uses `/users/me/password`.

Baseline: local `dev` and `origin/dev` at `af2b6a764cf3459c23c725d379173b3b8b46614e`; `main` at `3a7bba20bad8d8d15dabcea40b3f4bab47679aec`; working tree clean before plan creation.

Pre-flight: shared interfaces are the controller actor context, UserService command signatures, UserQueryService effective permissions, and frontend user API; policy service must be introduced before command hardening.

Ruling: platform operators use the existing company roles and target-resource school context; school users must match the target user's school, while conflicting body/query school IDs fail through the existing tenant guard. This preserves existing user-ID endpoints without inventing a second tenant selector contract; cost if wrong is that a caller expecting an explicit school selector will need a follow-up contract change.

