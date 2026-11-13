## Phase 01 – Tenancy & Security

Purpose: Establish multi-tenant boundaries and RBAC with complete CRUD for core actors.

### Models

Schools, Users, Roles, Permissions, UserPermissions, RefreshTokens, VerificationTokens, LoginHistory, FailedLogins, AuditLogs

### Modules

Schools, Users, Roles, Permissions, Auth (+ audit flows)

### Build Sequence

1. Roles/Permissions catalogs + guards (`roles.guard`, `permissions.guard`)
2. Schools CRUD (pagination, search, soft delete, stats)
3. Users CRUD + change password + assign role/permissions + profile
4. Auth: login/refresh/logout, token versioning, login history, failed attempts/lock
5. Audit logs for user/security-sensitive actions

### Cross-Cutting

- Enforce `school-access.guard` on school-scoped modules
- Add Swagger docs and examples on all endpoints
- DTO validation and enums from schema

### Seed Notes

- Seed SUPER_ADMIN, base roles (ADMIN, PRINCIPAL, TEACHER, PARENT, STUDENT)
- Seed permissions and role-permission joins

### Exit Criteria

- RBAC enforced; all listed endpoints functional and documented
- Security logs present for auth flows; rate limits planned (Phase 12/15)

### Verification

- Swagger try-outs for CRUD + auth flows; JWT applied; check login history
