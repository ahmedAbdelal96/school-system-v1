## Phase 03 – People

Purpose: Manage human actors relations and lifecycle.

### Models

Teachers, Parents, Students, ParentStudents

### Modules

Teachers, Parents, Students (enhance), ParentStudents link

### Build Sequence

1. Teachers CRUD (link to Users; subject expertise)
2. Parents CRUD (link to Users)
3. Students enhance (unique code per school, enrollment date, soft delete/restore)
4. ParentStudents: link parents to students (roles: father/mother/guardian)

### Cross-Cutting

- School access guard; role/permission matrix; Swagger
- Constraints: one student per school per user; unique codes per school

### Seed Notes

- Seed a teacher, 2 parents, and 2 students per class

### Exit Criteria

- All CRUD and links functional; permissions enforced

### Verification

- Create parent → link to student; teacher assigned to class/subjects
