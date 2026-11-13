# Student 360 Data Loading Architecture

## Strategy

To ensure optimal performance and domain isolation, Student 360 uses an **Initial Load vs. Lazy Load** pattern:

### Initial Shell Load

- `GET /students/:id`: Core student identity record.
- `GET /academic-years`: Active academic years for the header context selector.
- `GET /student-placements/students/:id?academicYearId=...`: Current enrollment details for selected academic year.

### Lazy Loading Per Tab

- **Overview**: Pre-fetched header context + summary cards.
- **Profile**: Initial `student` object; `PATCH /students/:id` on update.
- **Academic Enrollment**: `GET /student-placements/students/:id/enrollments`.
- **Placement & Movement**: `GET /student-placements/students/:id/history` & `GET /student-placements/classes`.
- **Attendance**: `GET /attendance-reports/students/:id/summary` & `GET /attendance-reports/students/:id/history`.
- **Grades & Exams**: `GET /exams-reports/students/:id/summary` & `GET /exams-reports/students/:id/history`.
- **Fees & Account**: `GET /fees-finance/ledger/:id`.
- **Guardians & Family**: `GET /parents/student/:id/parents`.
- **Health**: `GET /medical/students/:id`.
- **Notes**: `GET /teacher-notes?studentId=:id`.

## Mutation Query Invalidation Map

| Action | Affected Query Keys Invalidated |
| :--- | :--- |
| **Enroll Student** | `allEnrollments`, `enrollment`, `students` |
| **Assign / Move / Remove Placement** | `pending`, `classes`, `enrollment`, `history`, `students` |
| **Update Profile** | `students` |
| **Link / Unlink Guardian** | `parents` |
| **Add Medical Record** | `medical` |
| **Add Teacher Note** | `teacher-notes` |
