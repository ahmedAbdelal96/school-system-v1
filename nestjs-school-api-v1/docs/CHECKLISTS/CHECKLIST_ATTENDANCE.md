## Checklist – ATTENDANCE

### Scope

- [ ] Student/day attendance aggregates and queries

### Endpoints

- [ ] POST /attendance (bulk by class/date)
- [ ] GET /attendance?studentId=...&date=...

### Validation

- [ ] Within timetable; statuses enum (Present/Absent/Late/Excused)

### Acceptance

- [ ] Aggregates match class attendance entries; reports available
