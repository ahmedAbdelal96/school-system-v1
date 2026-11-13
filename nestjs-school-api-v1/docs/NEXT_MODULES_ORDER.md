## Backend Next Modules – Execution Order

This document lists the recommended next module to implement and the prioritized order for the remaining modules, optimized for clean dependencies, faster product value, and security consistency.

### Next module to implement

1. Student Wallets & Transactions (Phase 07 - Payments & Cafeteria)
   - Scope: Student financial management with transaction tracking
   - Why now: Financial operations require audit trails (just implemented)

### Recommended order for the remaining modules

Phase 02 – Academic Structure (completed) ✅

Phase 04 – Learning Flow 8. ✅ **Grading Scales & Items** – COMPLETE (Nov 10, 2025) 9. ✅ **Exams** – COMPLETE (Nov 10, 2025) 10. ✅ **Grades** – COMPLETE (Nov 10, 2025) 11. ✅ **Homework & Submissions** – COMPLETE (Nov 19, 2025) - Assignment management with file submissions and grading 12. ✅ **Subject Materials & Teacher Notes** – COMPLETE (Nov 19, 2025) - Materials distribution; teacher notes per student/class.

Phase 05 – Attendance & Calendar 13. ✅ **Daily Attendance (NFC-based)** – COMPLETE (Nov 19, 2025) - NFC-based attendance with real-time tracking 14. ✅ **Academic Attendance (Unified)** – COMPLETE (Nov 19, 2025) - Per-session roll calls tied to timetable 15. ✅ **Activity Attendance** – COMPLETE (Nov 19, 2025) - Attendance tracking for extracurricular activities and events 16. ✅ **Academic Calendar** – COMPLETE (Nov 19, 2025) - Terms, holidays, events for attendance constraints.

Phase 06 – Communications ✅ 16. **Announcements & Events** – COMPLETE (Nov 19, 2025) - School-wide messaging with role-based visibility and event management ✅ 17. **Messaging & Chats** – COMPLETE (Nov 22, 2025) - Real-time messaging with individual, group, and broadcast chats ✅ 18. **Notifications** – COMPLETE (Nov 22, 2025) - Template-based notification system with multi-channel delivery

Phase 07 – Payments & Cafeteria 19. ✅ **Student Wallets & Transactions** – Top-up/debit with immutable ledger. 20. Cafeteria (Items, Orders, OrderItems) – Menu, ordering, order state machine. 21. Student Fees – Issue/track invoices and statements. 22. Online Payments – Provider-agnostic checkout; secure webhook; reconciliation. 23. Partners, Offers, Redemptions – Discounts program with eligibility.

Phase 12 – Admin Operations ✅ 28. **Rate Limits** – COMPLETE (Nov 24, 2025) - Advanced API rate limiting with database-driven policies, real-time monitoring, and audit integration. 29. Rate Limits (policies) – Fine-grained route/user/school limits beyond the global guard. 30. Devices & NFC (Tags, Activation) – Provisioning/activation flows; usage logs. 31. App Usage Logs – Aggregations and dashboards. 32. School Settings & School Module (feature flags) – Per-school configuration and module toggles.

Phase 08 – Transport ✅ 24. **Transport** – COMPLETE (Nov 22, 2025) - Bus fleet management, routes, student assignments; comprehensive transport system.

Phase 09 – Library 25. **Library** – COMPLETE (Nov 22, 2025) - Complete library management with book catalog, borrowing system, fines, and comprehensive tracking.

Phase 09 – Library 25. Library Books & Borrow Records – Catalog, issue/return, penalties.

Phase 10 – Health ✅ 26. **Medical Records** – COMPLETE (Nov 22, 2025) - Comprehensive student medical records management with strict RBAC and auditing.

Phase 11 – Security & Compliance ✅ 27. **Audit Logs** – COMPLETE (Nov 23, 2025) - Comprehensive audit trail system for tracking all sensitive operations with advanced search and compliance features.

Phase 11 – Activities ✅ 27. **Activities** – COMPLETE (Nov 23, 2025) - Comprehensive extracurricular activities management with registration, attendance, feedback, and supervisor management.

Phase 12 – Admin Operations 28. **Audit Logs** – Record sensitive actions; searchable audit trail. 29. Rate Limits (policies) – Fine-grained route/user/school limits beyond the global guard. 30. Devices & NFC (Tags, Activation) – Provisioning/activation flows; usage logs. 31. App Usage Logs – Aggregations and dashboards. 32. School Settings & School Module (feature flags) – Per-school configuration and module toggles.

Phase 13 – Uploads & Media (enhance) 33. Uploads & Media Files – Thumbnails, retention, orphan cleanup; entity links.

Phase 14 – Archive & Multi-schema 34. Archive – Archive school data to separate schema; read-only access; restore.

Phase 15 – Hardening & QA 35. Hardening – Caching, deeper rate-limits, email verification, 2FA, tests, performance budgets, backups, observability.

### Cross-cutting requirements (apply to all modules)

- Use `@Auth({...})` and `@RequireSchoolAccess()` where relevant.
- Enforce DTO validation and Swagger docs.
- Apply pagination/filtering/sorting consistently.
- Emit audit logs for sensitive operations; consider caching hot reads.
- Keep permissions granular; prefer READ/CREATE/UPDATE/DELETE plus module-specific actions.

### Notes

- Current status: Auth, Schools, Users, Roles, Permissions, AcademicYears, Students, GradeLevels, Subjects, Classes, Teachers, Parents, ClassSubjects, Timetables, GradingScales, Exams, Grades, Homework & Submissions, Subject Materials & Teacher Notes, Academic Attendance (Unified), Activity Attendance, Academic Calendar, Attendance Reports & Analytics, Announcements & Events, Messaging & Chats, Notifications, Transport, Library, Medical Records, Activities implemented. Ready for Testing & Integration.
- Phase 02 (Academic Structure) is now COMPLETE ✅
- Each step should include seeds where helpful and e2e tests for core paths.

### Recently Completed Modules

- **Activities Module** (Nov 23, 2025) - Comprehensive extracurricular activities management with registration, attendance, feedback, and supervisor management
- **Medical Records Module** (Nov 22, 2025) - Comprehensive student medical records management with strict RBAC and auditing
- **Transport Module** (Nov 22, 2025) - Complete school transport system with bus fleet management, routes, and student assignments
- **Library Module** (Nov 22, 2025) - Complete library management with book catalog, borrowing system, fines, and comprehensive tracking
- **Notifications Module** (Nov 22, 2025) - Complete notification system with templates, multi-channel delivery, and inbox management
- **Messaging & Chats Module** (Nov 22, 2025) - Real-time messaging system with individual, group, and broadcast chats
- **Attendance Reports & Analytics Module** (Nov 19, 2025) - Comprehensive reporting system with advanced analytics across all attendance modules
- **Announcements & Events Module** (Nov 19, 2025) - Complete announcements and events management with role-based targeting and interactions
- **Test & Integration** (Nov 19, 2025) - Comprehensive testing and integration of all modules
- **Activity Attendance Module** (Nov 19, 2025) - Comprehensive attendance tracking for extracurricular activities and events
- **Academic Calendar Module** (Nov 19, 2025) - Complete calendar management with attendance constraints and event scheduling
- **Homework & Submissions Module** (Nov 19, 2025) - Complete assignment management with file uploads, submissions, and grading
- **Subject Materials & Teacher Notes Module** (Nov 19, 2025) - Educational materials distribution and teacher notes management
- **Daily Attendance Module (NFC-based)** (Nov 19, 2025) - Real-time NFC attendance tracking with analytics
- **Academic Attendance Module (Unified)** (Nov 19, 2025) - Per-session attendance recording with advanced analytics
- **Timetables Module** (Nov 10, 2025) - Weekly schedules with conflict detection
- **Grading Scales Module** (Nov 10, 2025) - Grade scales with GPA support and score validation
- **Exams Module** (Nov 10, 2025) - Exam management with automatic grade calculation and bulk result recording
- **Grades Module** (Nov 10, 2025) - Complete grade management with GPA calculation, aggregation, and transcript generation


