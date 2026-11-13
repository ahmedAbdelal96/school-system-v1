## Checklist – GRADE_LEVELS

### Scope

- [ ] Manage grade levels ordering within a school

### Endpoints

- [ ] CRUD /grade-levels
- [ ] PATCH /grade-levels/reorder (bulk order update)

### Validation

- [ ] Unique name per school; order integers continuous

### AuthZ

- [ ] ADMIN/PRINCIPAL manage; others read

### Acceptance

- [ ] Ordering persists and reflected in classes creation
