## Checklist – CLASSES

### Scope

- [x] Manage classes per grade level with capacity constraints

### Endpoints

- [x] CRUD /classes
- [x] GET /classes/:id/capacity (check capacity and enrollment status)
- [x] GET /classes/:id/check-access (school access validation)
- [x] GET /classes/school/:schoolId (get all classes for a school)
- [x] GET /classes/grade-level/:gradeLevelId (get all classes for a grade level)
- [x] GET /classes/:id/can-accept-students (check if class can accept more students)
- [x] POST /classes/:id/restore (restore soft-deleted class)

### Validation

- [x] Capacity constraints: maxStudents >= 1, minStudents >= 0, minStudents <= maxStudents
- [x] Grade level exists and belongs to the school
- [x] Unique class name per school
- [x] Cannot reduce max capacity below current student count
- [x] Cannot delete class with enrolled students

### AuthZ

- [x] ADMIN/PRINCIPAL manage; TEACHER read
- [x] School-scoped access control using @RequireSchoolAccess
- [x] Role-based access using @Auth decorator

### Acceptance

- [x] Classes bind to grade levels
- [x] Capacity checked and enforced
- [x] Full CRUD operations with soft delete/restore
- [x] Pagination, filtering, and sorting support
- [x] Swagger documentation complete
- [x] Helper methods for other modules (enrollment checks)
