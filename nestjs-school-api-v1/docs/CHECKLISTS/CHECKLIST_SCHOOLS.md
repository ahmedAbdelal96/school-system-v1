## Checklist – SCHOOLS

### Scope

- [ ] Manage schools CRUD, soft delete, and stats under multi-tenancy

### Endpoints

- [ ] POST /schools (SUPER_ADMIN)
- [ ] GET /schools (paginated, filter by status/type)
- [ ] GET /schools/:id
- [ ] PATCH /schools/:id (SUPER_ADMIN)
- [ ] DELETE /schools/:id (soft delete)
- [ ] GET /schools/:id/stats

### DTOs & Validation

- [ ] Create/Update DTOs with email/URL/enum validation
- [ ] Status enum: Active/Inactive/Suspended

### AuthZ & Tenancy

- [ ] Guards applied; SUPER_ADMIN for mutations; read for ADMIN/PRINCIPAL
- [ ] School scoping respected across dependent modules

### Service Logic

- [ ] Search by name/nameAr; filter/sort; soft delete flag or status handling
- [ ] Stats: counts for students/teachers/classes/users

### Cross-Cutting

- [ ] Swagger docs (examples) and error responses
- [ ] Logging + audit for mutations

### Testing

- [ ] e2e for CRUD + stats
- [ ] Seed at least 2 schools with different statuses

### Acceptance

- [ ] All endpoints documented and pass e2e; stats accurate
