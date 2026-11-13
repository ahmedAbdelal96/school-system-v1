## Phase 02 – Academic Structure

Purpose: Define curriculum scaffolding and timetabling under each school.

### Models

AcademicYears, GradeLevels, Subjects, Classes, ClassSubjects, Timetables

### Modules

AcademicYears (enhance), GradeLevels, Subjects, Classes, Timetables

### Build Sequence

1. AcademicYears CRUD + active year per school constraint
2. GradeLevels CRUD (ordered within school)
3. Subjects CRUD (+ code/short name uniqueness per school)
4. Classes CRUD (grade-level binding; capacity limits)
5. ClassSubjects (assign subjects/teacher per class)
6. Timetables (weekly schedule, conflict detection)

### Cross-Cutting

- School scoping enforced; pagination/search; Swagger
- Input validation (time ranges, weekdays, conflicts)

### Seed Notes

- Seed a typical year, 3 grade levels, 5 subjects, sample classes

### Exit Criteria

- Schools can create years, grade levels, subjects, classes and timetables

### Verification

- Create academic year → grade levels → subjects → class → timetable via Swagger
