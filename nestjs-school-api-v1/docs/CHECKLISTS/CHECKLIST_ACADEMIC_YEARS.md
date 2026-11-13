## Checklist – ACADEMIC_YEARS

### Scope

- [ ] Manage academic years per school; one active per school

### Endpoints

- [ ] CRUD /academic-years
- [ ] POST /academic-years/:id/activate (ensure single active)

### Validation

- [ ] Date ranges valid; no overlaps within school

### AuthZ

- [ ] ADMIN/PRINCIPAL manage; TEACHER read

### Logic

- [ ] Enforce single active year; cascade checks when deactivating

### Acceptance

- [ ] Activation exclusivity guaranteed; overlaps prevented
