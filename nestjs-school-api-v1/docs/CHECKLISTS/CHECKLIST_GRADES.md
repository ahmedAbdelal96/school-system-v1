## Checklist – GRADES

### Scope

- [ ] Record grades for exams/homework; compute aggregates

### Endpoints

- [ ] POST /grades (bulk)
- [ ] GET /grades?studentId=...&classId=...&subjectId=...

### Validation

- [ ] Score within scale; idempotent updates

### Acceptance

- [ ] Aggregates accurate; permissions enforced (teacher vs parent/student)
