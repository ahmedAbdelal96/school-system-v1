## Checklist – USERS

### Scope

- [ ] Manage users CRUD, passwords, roles/permissions, and profile within school

### Endpoints

- [ ] POST /users
- [ ] GET /users (search, filter by status/school/role)
- [ ] GET /users/:id
- [ ] PATCH /users/:id
- [ ] DELETE /users/:id (soft)
- [ ] PATCH /users/:id/password
- [ ] POST /users/:id/role
- [ ] POST /users/:id/permissions
- [ ] GET /users/:id/stats
- [ ] GET /users/me/profile

### DTOs & Validation

- [ ] Create/Update/ChangePassword/AssignRole/AssignPermissions DTOs
- [ ] Email unique; password policy; roleId/schoolId exist

### AuthZ & Tenancy

- [ ] Permissions: CREATE/VIEW/UPDATE/DELETE_USERS, MANAGE_ROLES, MANAGE_PERMISSIONS
- [ ] School scoping enforced; SUPER_ADMIN bypass optional

### Service Logic

- [ ] Password hashing; tokenVersion bump on password change
- [ ] Replace permissions atomically; user stats aggregation

### Cross-Cutting

- [ ] Swagger docs; logging; audit on sensitive changes

### Testing

- [ ] e2e CRUD; role/permission assignment; password change flow

### Acceptance

- [ ] All endpoints pass e2e; RBAC rules enforced
