## Phase 04 – Learning Flow

Purpose: Enable assignments, exams and grading lifecycle.

### Models

Homework, HomeworkSubmissions, SubjectMaterials, TeacherNotes, Exams, GradingScales, GradingScaleItems, Grades

### Modules

Homework, Materials, TeacherNotes, Exams, GradingScales, Grades

### Build Sequence

1. GradingScales (+ items) per school with validation
2. Homework CRUD; submissions (file uploads; due date; late flags)
3. SubjectMaterials CRUD (file links via Uploads)
4. TeacherNotes (per student/class)
5. Exams CRUD; grade entry with scale mapping; recalculation

### Cross-Cutting

- Upload integration; plagiarism/safe file types; caching of grade aggregates

### Exit Criteria

- Teachers can assign work/exams; students submit; grades visible per role

### Verification

- Seed a scale; create exam; enter grades; verify averages
