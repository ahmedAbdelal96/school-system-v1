## Checklist – PERMISSIONS

### Scope

- [ ] Manage permission catalog and user/role assignments

### Endpoints

- [ ] POST /permissions
- [ ] GET /permissions
- [ ] GET /permissions/:id
- [ ] PATCH /permissions/:id
- [ ] DELETE /permissions/:id (guard core permissions)

### DTOs & Validation

- [ ] Unique key; human-readable name/description

### AuthZ & Tenancy

- [ ] MANAGE_PERMISSIONS required; global vs school-scoped permissions policy

### Service Logic

- [ ] Safe updates; prevent breaking assignments

### Cross-Cutting

- [ ] Swagger docs; logging; audit

### Testing

- [ ] e2e CRUD; integrity with role/user assignments

### Acceptance

- [ ] Permission catalog stable; assignments remain consistent
