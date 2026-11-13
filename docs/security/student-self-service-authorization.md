# Student Self-Service Authorization

## Rules

1. The route requires the `Student` role and a school-scoped authenticated session.
2. The server resolves the student from `JWT.sub + schoolId`.
3. The resolved student must be active in the school and linked to exactly one student profile.
4. Academic filters must belong to the school and, when used, the student must have an enrollment for that year.
5. Term filters must belong to the selected academic year.
6. Finance, wallet, complaint, notification, attendance, grade, homework, material, activity, and event rows are filtered by the resolved student/school or by its validated enrollment class/subjects.
7. Complaint creation forces `relatedStudentId` to the resolved student; a client cannot associate another student.
8. Notification read operations require both `userId` and `schoolId` ownership.
9. Attachments remain validated by the existing Complaints/Uploads ownership checks.
10. Date history is bounded to 366 days; default attendance history is the last 30 days.

## Explicitly rejected attacks

- Changing a `studentId` query/body value: the canonical routes do not accept one.
- Changing `schoolId`: the effective tenant comes from the auth/tenant layer.
- Reading another student’s invoice, payment intent, complaint, homework submission, or notification ID: the underlying owner-scoped service/query rejects it.
- Reading another class’s homework/materials by modifying a class ID: class IDs are derived from `StudentAcademicYears`.

## M3.1 and M3.2 runtime evidence

An isolated development matrix used three real accounts authenticated through
`POST /auth/login`: Student A and Student B in the same school, and Student C in a
different school. The self routes returned each account's own profile/context. A's
invoice access rejected another student's invoice and a School B invoice with `404`.
Complaint ownership was also verified: A opened its own complaint (`200`), while B
and C received `404`, and their own lists did not contain A's complaint.

The self wallet route derives the wallet from the resolved Student and exposes no
wallet-id input. The management wallet routes remain outside the Student role.

M3.2 used isolated development-only records and the real login flow. Payment-intent
creation/read succeeded for the owner and was rejected for same-school and cross-school
foreign users. Foreign invoice selection was rejected. Confirmation checks rejected
foreign users before any payment mutation. Repeating an owner create request with the
same idempotency key returned the same intent. Homework submission and owner detail read
succeeded; another Student in the same school and a Student in another school received
`404` for the submission detail, duplicate submission returned `409`, and a Student could
not submit homework belonging to another school. The compatibility payment-intent routes
returned the same owner-scoped outcomes. Exact fixtures were cleaned after verification.
