# Student 360 Authenticated Smoke Test

## Environment

- Backend: `http://localhost:8000/api/v1`
- Frontend: `http://localhost:3000`
- `NODE_ENV=development`
- PostgreSQL: `localhost:5432/smart_school_system`
- Role: school `Admin`
- Tenant: Nile Buds Nursery - Cairo
- Student: `1ec4bf3b-489f-4709-a7f6-58ab3274c142`
- Academic year: `2025-2026`

No database reset, reseed, or production credentials were used. No test student or financial record was created or modified.

## Results

| Area | Result |
| --- | --- |
| Student 360 shell | Pass |
| Overview, Profile, Enrollment, Placement | Pass |
| Attendance | Pass after correcting the report date window |
| Grades & Exams | Pass |
| Fees and ledger read state | Pass |
| Guardians, Health, Notes | Pass |
| Arabic RTL | Pass |
| English LTR | Pass |
| Desktop, tablet, mobile overflow check | Pass |
| DatePicker | Pass; no native `input[type=date]` in the tested finance form |

## Defects found and fixed

1. Student attendance requests used a 2000–2100 date range. The backend intentionally limits attendance reports to 180 days, so the Student 360 tab received HTTP 400 responses and remained in a loading state. The frontend now derives the selected academic-year dates and sends a bounded recent 180-day window within that year.
2. Arabic Student 360 displayed raw `Active`, `Open`, and `Paid` values. These are now localized in the header, enrollment table, and invoice table.
3. Finance summary amounts were rendered with a literal `$` prefix (`$54235 EGP`). Amounts now use locale-aware formatting with `EGP` in English and `ج.م` in Arabic.

## Smoke evidence

- Attendance API returned HTTP 200 with the bounded date range.
- Exam summary/history returned HTTP 200 and showed a valid empty state for a student with no exam results.
- Finance invoice modal opened with the student context and fee structures.
- Arabic DatePicker rendered localized month/day labels.
- Paid invoices showed only cancellation; open invoices showed payment, waiver, and cancellation actions.
- No page-level horizontal overflow was detected at 1280px, 768px, or 390px viewport widths.

## Limitations

The smoke test intentionally did not submit invoice, payment, adjustment, waiver, cancellation, guardian, medical, or note mutations against normal development data. Those workflows require an isolated fixture or explicit cleanup plan before mutation testing.
