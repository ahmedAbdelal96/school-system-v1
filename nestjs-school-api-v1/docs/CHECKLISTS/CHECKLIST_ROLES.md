## Checklist – ROLES

### Scope

- [ ] Manage roles and their metadata; integrate with permissions matrix

### Endpoints

- [ ] POST /roles
- [ ] GET /roles
- [ ] GET /roles/:id
- [ ] PATCH /roles/:id
- [ ] DELETE /roles/:id (soft or protected if in use)

### DTOs & Validation

- [ ] Unique role name per school (except global roles)

### AuthZ & Tenancy

- [ ] MANAGE_ROLES permission required; school scoping

### Service Logic

- [ ] Prevent removal if assigned (or reassign strategy)

### Cross-Cutting

- [ ] Swagger docs; logging; audit

### Testing

- [ ] e2e CRUD; constraint tests

### Acceptance

- [ ] Role lifecycle stable; constraints enforced
