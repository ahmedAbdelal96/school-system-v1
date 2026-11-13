## Checklist – PARENTS

### Scope

- [x] Manage parents linked to users with school associations and student relationships

### Endpoints

- [x] CRUD /parents (Create, Read, Update, Delete)
- [x] GET /parents (with pagination, filtering by school/student, search, relationship)
- [x] POST /parents/link-student (link parent to student)
- [x] DELETE /parents/unlink-student/:parentId/:studentId (unlink parent from student)
- [x] GET /parents/:parentId/students (get all students for a parent)
- [x] GET /parents/student/:studentId/parents (get all parents for a student)
- [x] GET /parents/:id/check-access (school access validation)
- [x] GET /parents/school/:schoolId (get all parents for a school)
- [x] GET /parents/user/:userId (get all parent records for a user)
- [x] GET /parents/user/:userId/is-parent (check if user is a parent)
- [x] POST /parents/:id/restore (restore soft-deleted parent)

### Validation

- [x] User must exist and have PARENT role
- [x] School must exist
- [x] Unique parent per user per school (one user can be parent at multiple schools)
- [x] Cannot delete parent with linked students
- [x] Student must belong to same school when linking
- [x] Prevent duplicate parent-student links

### AuthZ

- [x] ADMIN/PRINCIPAL manage; TEACHER/PARENT read
- [x] School-scoped access control using @RequireSchoolAccess
- [x] Role-based access using @Auth decorator
- [x] Parents can view their own information and linked students

### Acceptance

- [x] Parents linked to users with PARENT role
- [x] Parents can be linked to multiple students
- [x] Full CRUD operations with soft delete/restore
- [x] Parent-student relationship management (link/unlink)
- [x] Pagination, filtering, and sorting support
- [x] Filter parents by student
- [x] Swagger documentation complete
- [x] Profile merged from Users (fullName, email, phone, avatar)
