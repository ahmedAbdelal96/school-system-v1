## Checklist – TEACHERS

### Scope

- [x] Manage teachers linked to users with school associations

### Endpoints

- [x] CRUD /teachers (Create, Read, Delete)
- [x] GET /teachers (with pagination, filtering by school, search)
- [x] GET /teachers/:id/check-access (school access validation)
- [x] GET /teachers/school/:schoolId (get all teachers for a school)
- [x] GET /teachers/user/:userId (get all teacher records for a user)
- [x] GET /teachers/user/:userId/is-teacher (check if user is a teacher)
- [x] GET /teachers/user/:userId/school/:schoolId (get specific teacher record)
- [x] POST /teachers/:id/restore (restore soft-deleted teacher)

### Validation

- [x] User must exist and have TEACHER role
- [x] School must exist
- [x] Unique teacher per user per school (one user can be teacher at multiple schools)
- [x] Cannot delete teacher with active assignments (class subjects, homework, timetables)

### AuthZ

- [x] ADMIN/PRINCIPAL manage; TEACHER read
- [x] School-scoped access control using @RequireSchoolAccess
- [x] Role-based access using @Auth decorator

### Acceptance

- [x] Teachers linked to users with TEACHER role
- [x] Teachers can be assigned to multiple schools
- [x] Full CRUD operations with soft delete/restore
- [x] Pagination, filtering, and sorting support
- [x] Swagger documentation complete
- [x] Helper methods for other modules (ClassSubjects, Timetables, Homework)
