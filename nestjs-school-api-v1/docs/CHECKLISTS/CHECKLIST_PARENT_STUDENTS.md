## Checklist – PARENT_STUDENTS

### Scope

- [ ] Link parents to students with relation type (father/mother/guardian)

### Endpoints

- [ ] POST /parent-students
- [ ] GET /parent-students?studentId=...&parentId=...
- [ ] DELETE /parent-students/:id

### Validation

- [ ] No duplicate link per (parent, student); relation type enum

### Acceptance

- [ ] Linked parents visible in student profile and vice versa
