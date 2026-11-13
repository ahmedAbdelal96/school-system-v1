## Checklist – SUBJECTS

### Scope

- [x] Manage subjects catalog per school

### Endpoints

- [x] CRUD /subjects
- [x] GET /subjects/:id/check-access (school access validation)
- [x] GET /subjects/school/:schoolId (get all subjects for a school)
- [x] POST /subjects/:id/restore (restore soft-deleted subject)

### Validation

- [x] Unique code per school; name required; optional nameAr
- [x] Validation for code, name uniqueness within school
- [x] Check if subject is in use before deletion (classes, exams, homework, timetables)

### AuthZ

- [x] ADMIN/PRINCIPAL manage; TEACHER read
- [x] School-scoped access control using @RequireSchoolAccess
- [x] Role-based access using @Auth decorator

### Acceptance

- [x] Subjects usable for class subject assignments
- [x] Full CRUD operations with soft delete/restore
- [x] Pagination, filtering, and sorting support
- [x] Swagger documentation complete
