# Student 360 — Current-State Audit

Status: Phase 8A discovery only. Findings below are based on the current frontend, backend controllers/services, Prisma schema, and API clients. No production behavior was changed.

## Current frontend structure

The target route is `school-dashboard/src/app/[locale]/admin/students/[id]/page.tsx`. It renders `StudentDetails` with `basePath="/admin"`.

`StudentDetails` currently:

- reads one student through `GET /students/:id`;
- shows a back button, name, email, avatar/initial, status, phone, Arabic name, and created date;
- shows school, current summary grade, and current summary class;
- embeds `StudentPlacementPanel`;
- links to the separate edit page through `/admin/students/:id/edit`.

It does not currently contain tabs, URL tab state, enrollment history, guardians, attendance, grades, fees, or other Student 360 sections. Several labels and loading/error messages are still hard-coded English strings, so the page is not yet consistent with the Arabic/English product requirement.

## Existing student-related frontend entry points

| Area | Current page/API surface | Student 360 disposition |
|---|---|---|
| Student list | `/admin/students` → `/students` list API | Keep separate; link into 360 |
| Admission | `/admin/students/admission` → `/student-admissions` | Keep as creation flow |
| Profile | `/admin/students/:id` → `GET /students/:id` | Canonical 360 shell |
| Profile edit | `/admin/students/:id/edit` → `PATCH /students/:id` | Keep as profile-only edit; placement is blocked server-side |
| Bulk placement | `/admin/students/placement` → `/student-placements/*` | Keep separate high-volume workflow |
| Individual placement | Embedded `StudentPlacementPanel` → enrollment/history and placement commands | Embed in Academic Enrollment / Placement tab |
| Attendance reports | `/admin/reports/attendance/students/:studentId` and report APIs | Summarize/link first; lazy-load detail |
| Exams reports | `/admin/reports/exams/students` and exams report APIs | Summarize/link first; lazy-load detail |
| Parent child workspace | `/parent/children/:studentId/*` | Separate audience experience; reuse contracts where safe |
| Medical | `/admin/medical-records` and record detail pages | Embed summary; retain medical management permissions |
| Library | `/admin/library/borrowings` | Embed borrowing summary; retain library workflow |
| Transport | Admin transport pages and `/transport` APIs | Embed assignment/status summary; retain route management |
| NFC | `/admin/nfc/students/:studentId/*` | Embed current card/history only if permission exists |

The frontend already has API clients for attendance reports, exams reports, grades, homework, fees, medical, library, transport, NFC, parent links, teacher notes, and placement. It does not have one coherent 360 query model or tab composition yet.

## Confirmed current risks and duplication

1. `Students.gradeLevelId` and `Students.classId` are current-summary fields. Academic-year placement is stored in `StudentAcademicYears`; the placement service updates both together. A 360 historical view must not infer past context from the summary fields.
2. The generic student update endpoint rejects grade/class changes, which is correct for placement safety. The frontend edit form must not present those fields as ordinary profile edits.
3. `StudentDetails` currently has no explicit permission-aware action model. The backend remains the security boundary, but the UI can expose actions before a 403 is returned.
4. Student-scoped APIs are inconsistent in pagination and context. Some accept academic year/term, some only accept `studentId`, and some return unpaginated arrays.
5. Finance and medical data are high-sensitivity areas. They must not be loaded into the initial request or shown solely because a user can view the student profile.
6. There are separate parent-facing child pages and admin-facing student pages. They should not be merged into one permission model.

## Data model relevant to 360

Confirmed Prisma relationships include:

- `Students`: identity/account link, school, current summary grade/class, admission status, status, identifiers, and relations to academic, finance, attendance, guardian, medical, library, transport, notes, wallet, activities, and submissions.
- `StudentAcademicYears`: canonical enrollment per student/year, grade, class, status, and `placementStatus`; unique per student and academic year.
- `StudentPlacementHistory`: school/year/grade, previous/new class, action, reason, effective date, and actor.
- `ParentStudents`: school-scoped guardian links with relationship and `isPrimary`.
- Attendance, grades, exams, homework, invoices/payments, medical records, borrow records, bus routes, and notes each retain a direct student relation; their historical academic context varies and must be checked per module.

## Current-state conclusion

The current page is a profile detail screen with one operational panel, not a Student 360 workspace. The safe foundation already available is the existing student read endpoint plus lazy domain APIs and the canonical placement service. The next implementation should compose those contracts behind a tabbed shell and add only narrowly scoped summary endpoints where the existing contracts cannot provide a correct, tenant-scoped header or overview.

