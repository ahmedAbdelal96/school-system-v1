# Frontend Modules Priority (Source of Truth)

Last updated: 2026-03-24 (messaging DONE, audit-logs DONE, security DONE, uploads/storage DONE, rate-limits DONE, build PASS)
Owner: Frontend Team
Status: Active Reference

---

## 1) Purpose

This file is the **single reference** for frontend module status versus backend capabilities.
It is based on the actual codebase snapshot (routes + features + API layer), not assumptions.

Paths audited:
- `src/app/[locale]/*`
- `src/features/*`
- `src/lib/api/*`
- backend modules: `nestjs-school-api-v1/src/modules/*`

---

## 2) Current Snapshot (Reality)

### 2.1 Backend modules total
- Backend modules discovered: **38**

### 2.2 Frontend implementation coverage (high-level)
- Fully implemented (Route + API + Feature): **30 modules**
- Partially implemented: **3 modules**
- Missing / not started in frontend: **6 modules**

### 2.3 Active route coverage by role

- Admin routes: strong coverage for core academics and operations
- Teacher routes: exams, grades, homework
- Student routes: exams, homework
- Parent routes: child profile + attendance + grades
- Super-admin routes: dashboard, schools, users, roles, permissions

---

## 3) Module Parity Matrix

Legend:
- `DONE`: usable frontend module exists (list/forms/details + APIs in place)
- `PARTIAL`: some APIs/pages exist, but not complete module workflow
- `MISSING`: backend exists but frontend module is not implemented

| Backend Module | Frontend Status | Notes |
|---|---|---|
| auth | DONE | Login/session/auth hooks and auth routes exist |
| dashboard | DONE | Admin dashboard + data hooks exist |
| students | DONE | List/create/edit/details implemented |
| teachers | DONE | List/create/edit/details implemented |
| classes | DONE | List/create/edit/details implemented |
| grade-levels | DONE | List/create/edit implemented |
| subjects | DONE | Under `admin/academics/subjects` |
| class-subjects | DONE | Under `admin/academics/class-subjects` |
| teacher-subjects | DONE | Under `admin/academics/teacher-subjects` |
| academic-years | DONE | List/create/edit/details implemented |
| academic-calendar | DONE | Calendar view + hooks exist |
| activities | DONE | List/create/edit/details implemented |
| announcements-events | DONE | Split into `announcements` + `events` in FE |
| exams | DONE | Admin + teacher + student flows implemented |
| grades | DONE | Reports + grade pages implemented |
| grading-scales | DONE | Under `admin/grades/scales` |
| homework | DONE | Admin/teacher/student routes implemented |
| timetables | DONE | Admin timetable routes + APIs exist |
| transport | DONE | Buses/routes/trips live routes present |
| parents | PARTIAL | Parent APIs exist, parent management module incomplete |
| users | DONE | Super-admin: full list/create/edit/details + role assignment + password reset |
| counters | PARTIAL | API/hook used for KPIs; no dedicated admin module |
| academic-terms | PARTIAL | API/hook exists; full term management UX limited |
| attendance | DONE | List/check-in/details implemented (manual check-in, filters, KPIs) |
| class-attendance | REMOVED | Removed from backend; merged into `attendance` |
| activity-attendance | DONE | Admin list page + session marking (via ActivityDetails tab) implemented |
| attendance-reports | MISSING | Missing report screens (deferred to final phase) |
| notifications | DONE | Bell dropdown (real-time, all roles) + admin send/bulk/templates |
| messaging | DONE | Admin chats list/chat room/create/group members/unread/read flows implemented |
| library | DONE | Admin books CRUD + KPIs + borrowings management; Student browse + my borrowings |
| medicalRecords | DONE | Admin CRUD + KPIs + stats + Parent read-only view with summary |
| schools | DONE | Super-admin: list/create/edit/details + stats implemented |
| roles | DONE | Super-admin: list/create/edit (soft delete) implemented |
| permissions | DONE | Super-admin: list/create/edit/delete (permanent) implemented |
| security | DONE | Super-admin security center (overview KPIs, failed logins, locked users, unlock action) |
| audit-logs | DONE | Super-admin list + filters + details + stats KPIs implemented |
| storage | DONE | Unified with uploads in admin module at `admin/uploads-storage` |
| uploads | DONE | Upload/list/filter/delete/restore/hard-delete + stats implemented |
| rate-limits | DONE | Super-admin operational dashboard with list/KPIs/create/update/delete/status |
| teacher-notes | DONE | Admin table + KPIs + monthly chart; Teacher card-board with inline form |
| subject-materials | DONE | Admin CRUD + Teacher my-materials + Student card grid |

---

## 4) Implemented Frontend Route Inventory

### 4.1 Admin (`/[locale]/admin`)
Implemented groups:
- `dashboard`
- `students`
- `teachers`
- `classes`
- `grade-levels`
- `academic-years`
- `academic-calendar`
- `academics/subjects`
- `academics/class-subjects`
- `academics/teacher-subjects`
- `activities`
- `announcements`
- `events`
- `exams`
- `grades/reports`
- `grades/scales`
- `homework`
- `timetables`
- `transport/buses`
- `transport/routes`
- `transport/trips/[id]/live`
- `uploads-storage`

### 4.2 Teacher (`/[locale]/teacher`)
- `exams`
- `grades`
- `homework`

### 4.3 Student (`/[locale]/student`)
- `exams`
- `homework`

### 4.4 Parent (`/[locale]/parent`)
- `children/[studentId]`
- `children/[studentId]/attendance`
- `children/[studentId]/grades`

### 4.5 Super Admin (`/[locale]/super-admin`)
- `dashboard`
- `schools` (list + new + [id] + [id]/edit)
- `users` (list + new + [id] + [id]/edit)
- `roles` (list + new + [id]/edit)
- `permissions` (list + new + [id]/edit)
- `audit-logs` (list + filters + detail dialog)
- `settings/security` (security center dashboard)
- `rate-limits` (operational dashboard)

---

## 5) Priority Plan (From Current State)

## P0 (Immediate - operational gap)
1. Attendance suite:
- ~~attendance~~ ✅ Done (single owner for daily + class/session)
- ~~class-attendance~~ ✅ Removed from backend
- ~~activity-attendance~~ ✅ Done
- attendance-reports *(Deferred to final phase by decision)*

2. Platform admin essentials:
- ~~schools~~ ✅ Done
- ~~users (full management UX)~~ ✅ Done
- ~~roles~~ ✅ Done
- ~~permissions~~ ✅ Done

## P1 (High)
- ~~notifications~~ ✅ Done
- ~~messaging~~ ✅ Done
- ~~subject-materials~~ ✅ Done
- ~~teacher-notes~~ ✅ Done

## P2 (Medium)
- ~~uploads/storage~~ ✅ Done
- ~~library~~ ✅ Done
- ~~medicalRecords~~ ✅ Done
- ~~rate-limits~~ ✅ Done

---

## 6) Quality Gates for Any New Module

A module is marked `DONE` only if all are true:
- Route(s) exist for target role(s)
- API client + hooks exist
- List page uses shared DataTable + unified actions + pagination
- Create/Edit forms enforce frontend validation matching backend DTO
- i18n complete for `en` and `ar`
- Empty/loading/error states implemented

---

## 7) Update Process (Keep This File Up-to-Date)

When a module changes status:
1. Update matrix row (`DONE/PARTIAL/MISSING`)
2. Update route inventory if new route added
3. Add note in `FRONTEND_PRODUCTION_RECOVERY_PLAN.md` work log
4. Re-run checks:
- `npm run check:nav`
- `npm run check:i18n`

---

## 8) Notes

- Some backend modules are infrastructure/internal and may not require full end-user UI.
- `announcements-events` is represented in frontend as separate `announcements` and `events` modules.
- This file intentionally reflects **actual implementation status**, not target roadmap language.
