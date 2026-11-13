# Student 360 Operational Actions Audit

## Audit of Domain Actions Across Tabs

| Tab | Displayed Information | Supported Operational Actions | Reused Backend Endpoint | Auth & Roles Required | UX Pattern |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Overview** | Student summary, active enrollment/section, actionable alerts | Jump to tab workflows (Enroll, Assign Section, Move, Record Payment, Link Guardian) | N/A (Delegates to domain tabs) | Inherited per action | Deep link / Tab Switch |
| **Personal Profile** | Identity & contact details, birth date, national ID | Edit Identity & Contact details | `PATCH /students/:id` | `@Auth({ roles: ['Admin', 'Manager'] })` | Modal Form |
| **Academic Enrollment** | Historical list of `StudentAcademicYears` records | Enroll Student in Academic Year | `POST /student-placements/enroll` | `@Auth({ roles: ['Admin', 'Superadmin'] })` | Modal Form |
| **Placement & Movement** | Selected-year enrollment details, section capacity, history timeline | Assign Section <br> Move Section <br> Remove Section | `POST /student-placements/assign`<br>`POST /student-placements/move`<br>`POST /student-placements/remove` | `@Auth({ roles: ['Admin', 'Superadmin'] })` | Modal Form |
| **Attendance** | Attendance rate %, present/absent/late counts, event log | View attendance history <br> Deep-link to Full Attendance Module | `GET /attendance-reports/students/:id/summary`<br>`GET /attendance-reports/students/:id/history` | `@Auth({ roles: ['Admin', 'Teacher'] })` | Page View & Deep Link (`/admin/attendance?studentId=:id`) |
| **Grades & Exams** | Average score, completed exams, overall grade, exam history | View subject scores & exam results <br> Deep-link to Exam Module | `GET /exams-reports/students/:id/summary`<br>`GET /exams-reports/students/:id/history` | `@Auth({ roles: ['Admin', 'Teacher'] })` | Page View & Deep Link (`/admin/exams?studentId=:id`) |
| **Fees & Account** | Outstanding balance, total invoiced, total paid, ledger timeline | View ledger & balance <br> Deep-link to Finance Module | `GET /fees-finance/ledger/:studentId` | `@Auth({ roles: ['Admin', 'Accountant', 'Manager'] })` | Page View & Deep Link (`/admin/fees-finance?studentId=:id`) |
| **Guardians & Family** | Linked parents cards, primary contact indicator | Link Existing Guardian <br> Unlink Guardian | `POST /parents/link-student`<br>`DELETE /parents/unlink-student/:parentId/:studentId` | `@Auth({ roles: ['Admin', 'Principal'] })` | Modal Form & Confirm Dialog |
| **Health** | Medical conditions, allergies, severity, doctor name | View health records <br> Add Medical Record | `GET /medical/students/:id`<br>`POST /medical/records` | `@Auth({ roles: ['Admin', 'Teacher'] })` | Modal Form |
| **Notes** | Teacher & admin notes timeline | View notes timeline <br> Add New Student Note | `GET /teacher-notes?studentId=:id`<br>`POST /teacher-notes` | `@Auth({ roles: ['Admin', 'Teacher'] })` | Modal Form |
