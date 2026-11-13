## Checklist – CLASS_SUBJECTS

### Scope

- [x] Assign subjects (and teacher) to classes
- [x] Manage class-subject-teacher relationships
- [x] Support bulk assignments and individual assignments

### Endpoints

- [x] POST /class-subjects (single assignment)
- [x] POST /class-subjects/bulk-assign (bulk assignment)
- [x] GET /class-subjects (with filtering: classId, subjectId, teacherId, schoolId)
- [x] GET /class-subjects/:id (get single assignment)
- [x] PATCH /class-subjects/:id (update teacher assignment)
- [x] DELETE /class-subjects/:id (remove assignment)
- [x] GET /class-subjects/class/:classId/subjects (get all subjects for a class)
- [x] GET /class-subjects/subject/:subjectId/classes (get all classes for a subject)
- [x] GET /class-subjects/teacher/:teacherId/classes (get all classes for a teacher)
- [x] GET /class-subjects/teacher/:teacherId/class/:classId/subject/:subjectId/teaches (check if teacher teaches subject in class)

### Validation

- [x] Subject exists and belongs to school
- [x] Teacher exists and is registered at school
- [x] Class exists and belongs to school
- [x] No duplicate assignments per class/subject
- [x] All entities must belong to the same school

### AuthZ

- [x] ADMIN/PRINCIPAL manage assignments
- [x] TEACHER can view assignments
- [x] School-scoped access control using @RequireSchoolAccess
- [x] Role-based access using @Auth decorator

### Acceptance

- [x] Class schedule uses assigned subjects/teachers
- [x] Bulk assignment with error handling
- [x] Full CRUD operations
- [x] Comprehensive filtering and querying
- [x] Teacher workload tracking (classes taught)
- [x] Swagger documentation complete
