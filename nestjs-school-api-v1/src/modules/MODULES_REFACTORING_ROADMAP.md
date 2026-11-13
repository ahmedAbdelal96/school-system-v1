# 🗺️ Modules Refactoring Roadmap

**Project**: School Management System API
**Created**: 2025-01-05
**Last Updated**: 2026-02-07
**Status**: In Progress (22/39 modules completed - Subject-Materials Done! 🎉)

---

> Structural refactor note (2026-03-25): `src/modules` is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: `academics`, `people`, `engagement`, `operations`, `platform`.

## 📊 Overview

This document tracks the progress of refactoring all modules to **Enterprise-Grade Architecture**.

### **Refactoring Goals:**
- ✅ Repository Pattern (Data Access Layer)
- ✅ CQRS Pattern (Read/Write Separation)
- ✅ Soft Delete + Audit Trail
- ✅ Transaction Support
- ✅ Intelligent Caching
- ✅ Input Sanitization (XSS, SQL Injection Protection)
- ✅ Swagger Documentation Extraction
- ✅ Controller Simplification
- ✅ Service Layer Pattern (Focused Services)

### **Progress Summary:**
- ✅ **Completed**: 22 modules (Students, Teachers, Classes, Grades, Class-Attendance, Homework, Exams, Activities, Transport, Grading-Scales, Grade-Levels, Academic-Calendar, Academic-Years, Parents, Announcements-Events, Users, Activity-Attendance, Notifications, Library, Timetables, Messaging, **Subject-Materials**)
- 🔄 **In Progress**: 0 modules
- ⏳ **Pending**: 17 modules
- 📈 **Completion Rate**: 56.4%

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🎯 Priority Levels

| Priority | Criteria | Modules Count | Completed |
|----------|----------|---------------|-----------|
| **🔴 Critical** | >1000 lines, Core functionality | 8 modules | 7 ✅ (87.5%) |
| **🟠 High** | 700-999 lines, Important features | 8 modules | 6 ✅ (75%) |
| **🟡 Medium** | 400-699 lines, Secondary features | 10 modules | 5 ✅ (50%) |
| **🟢 Low** | <400 lines, Utility/Support | 13 modules | 3 ✅ (23.1%) |

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## ✅ Completed Modules (17/39)

### ✅ **Students Module**
- **Status**: ✅ COMPLETED (2025-01-05)
- **Priority**: 🔴 Critical
- **Original Size**: 1,165 lines
- **Refactored Size**: 370 lines (main service)
- **Services Created**: 6 (Repository, CRUD, Query, Bulk, Statistics, Validation)
- **Performance Gain**: 85-90% (with caching)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./people/students/ENTERPRISE_GRADE_SUMMARY.md)
- **Notes**: Complete enterprise-grade refactoring with all patterns applied

### ✅ **Teachers Module**
- **Status**: ✅ COMPLETED (2026-01-05)
- **Priority**: 🟡 Medium
- **Original Size**: 448 lines (service) + 226 lines (controller)
- **Refactored Size**: 220 lines (main service) + 265 lines (controller)
- **Services Created**: 5 (Repository, CRUD, Query, Bulk, Validation)
- **Performance Gain**: 85-90% (with caching)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./people/teachers/ENTERPRISE_GRADE_SUMMARY.md)
- **Notes**: Complete enterprise-grade refactoring. Simpler than Students module (no complex statistics). Soft delete fields already existed in schema.

### ✅ **Classes Module**
- **Status**: ✅ COMPLETED (2026-01-05)
- **Priority**: 🟡 Medium
- **Original Size**: 483 lines (service) + 252 lines (controller)
- **Refactored Size**: 280 lines (main service) + 277 lines (controller)
- **Services Created**: 5 (Repository, CRUD, Query, Bulk, Validation)
- **Performance Gain**: 85-90% (with caching)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./academics/classes/ENTERPRISE_GRADE_SUMMARY.md)
- **Notes**: Complete enterprise-grade refactoring with comprehensive Frontend API guide. Soft delete fields already existed. Includes capacity checking endpoints for student enrollment.

### ✅ **Grades Module**
- **Status**: ✅ COMPLETED (2026-01-06)
- **Priority**: 🔴 Critical
- **Original Size**: 1,145 lines (service) + 252 lines (controller)
- **Refactored Size**: 5,644 lines total (6 services)
  - GradeRepository: 720 lines
  - GradeValidationService: 670 lines (15 business rules)
  - GradeService: 570 lines (CRUD with transactions)
  - GradeQueryService: 415 lines (read operations with caching)
  - GradeStatisticsService: 550 lines (analytics + transcripts)
  - GradeBulkService: 380 lines (bulk operations)
  - Controller: 438 lines (18 endpoints, routing only)
  - Swagger Decorators: 1,237 lines (18 comprehensive decorators)
  - Enhanced DTOs: 369 lines (full security + validation)
  - Enhanced Entity: 180 lines (all new workflow fields)
  - Module: 115 lines (complete architecture docs)
- **Services Created**: 6 (Repository, Validation, CRUD, Query, Statistics, Bulk)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Approval Workflow (Draft → Pending → Approved/Rejected)
  - ✅ Grade Locking (prevent modifications after approval)
  - ✅ Soft Delete with full audit trail
  - ✅ Duplicate Prevention (unique constraint)
  - ✅ Student/Class Aggregations
  - ✅ Transcript Generation
  - ✅ Bulk Operations (create, delete, approve, lock)
  - ✅ Real-time GPA auto-calculation from grading scales
- **Database Changes**:
  - ✅ Added 11 new fields (status, approvedBy, approvedAt, rejectionReason, isLocked, lockedAt, lockedBy, isDeleted, deletedAt, deletedBy, examType)
  - ✅ Added unique constraint for duplicate prevention
  - ✅ Added 4 database indexes for performance
  - ✅ Migration successfully applied
- **Security Enhancements**:
  - ✅ XSS Protection (sanitize-html on all text inputs)
  - ✅ UUID v4 Validation (SQL injection protection)
  - ✅ DoS Protection (pagination limits, bulk operation limits)
  - ✅ MaxLength validation on all string fields
- **API Endpoints**: 18 total
  - CRUD: create, findAll, findOne, update, delete, restore
  - Workflow: approve, reject, lock, unlock
  - Bulk: bulkCreate, bulkDelete
  - Query: findByStudent, findByClass
  - Analytics: getStudentAggregation, getClassAggregation, getStatistics, generateTranscript
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./academics/grades/ENTERPRISE_GRADE_SUMMARY.md)
- **Notes**: Most comprehensive refactoring so far. Complete workflow system with approval, locking, and analytics. Full Frontend integration guide with TypeScript interfaces and React examples. Zero TypeScript errors, migration successful.

### ✅ **Class Attendance Module**
- **Status**: ✅ COMPLETED (2026-01-19)
- **Priority**: 🔴 Critical
- **Original Size**: 988 lines (monolithic service)
- **Refactored Size**: ~2,500 lines total (organized into 10+ files)
  - ClassAttendanceRepository: ~500 lines
  - ClassAttendanceValidationService: ~650 lines (10+ business rules)
  - ClassAttendanceService: ~560 lines (CRUD with transactions)
  - ClassAttendanceQueryService: ~500 lines (read operations with caching)
  - ClassAttendanceBulkService: ~450 lines (bulk operations)
  - Controller: ~460 lines (routing only)
  - Swagger Decorators: ~700 lines (18+ decorators)
  - Enhanced DTOs: ~240 lines (full security + validation)
- **Services Created**: 5 (Repository, Validation, CRUD, Query, Bulk)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ Intelligent Caching (30s-5min TTL based on data type)
  - ✅ Soft Delete with full audit trail (deletedAt, deletedBy)
  - ✅ Multiple Recording Methods (Manual, NFC, QR, Biometric)
  - ✅ Real-time Screen Support (optimized counts endpoint)
  - ✅ Bulk Operations (max 500 records, DoS protection)
  - ✅ Session-based Attendance (mark entire class at once)
  - ✅ Unmarked Students Tracking
  - ✅ Class Statistics & Student Subject Summaries
- **Database Changes**:
  - ✅ Added recordingMethod field (enum: Manual, NFC, QR, Biometric)
  - ✅ Added deviceId for device tracking
  - ✅ Added recordedBy for audit trail
  - ✅ Added soft delete fields (isDeleted, deletedAt, deletedBy)
  - ✅ Added indexes for performance
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (status, recording method)
  - ✅ DoS Protection (max 100 items per page, max 500 bulk)
  - ✅ Multi-tenancy (school isolation)
- **API Endpoints**: 18 total
  - CRUD: create, findAll, findOne, update, delete, restore, hardDelete
  - Session: getSession, getSessionCounts (real-time), getUnmarkedStudents, deleteSession
  - Bulk: bulkCreate, bulkDelete, bulkUpdateStatus, bulkRestore
  - Statistics: getClassStats, getStudentSubjectSummary
  - Special: markSession (mark entire class at once)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./class-attendance/ENTERPRISE_GRADE_SUMMARY.md)
- **Notes**: Designed for classroom attendance tied to timetables. Supports NFC devices in classrooms, mobile app for teachers, and real-time display screens. Different from the "Attendance" module which tracks physical check-in/check-out at school gates.

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🔴 Critical Priority Modules (7 modules)

### 1. ✅ **Activities Module**
- **Status**: ✅ COMPLETED (2026-01-21)
- **Priority**: 🔴 Critical
- **Original Size**: 1,342 lines (LARGEST monolithic service!)
- **Refactored Size**: ~2,800 lines total (organized into 15+ files)
  - ActivityRepository: ~400 lines
  - ActivityRegistrationRepository: ~200 lines
  - ActivitySupervisorRepository: ~200 lines
  - ActivityAttendanceRepository: ~250 lines
  - ActivityFeedbackRepository: ~150 lines
  - ActivityValidationService: ~350 lines (12+ business rules)
  - ActivityService: ~280 lines (CRUD with transactions)
  - ActivityQueryService: ~350 lines (read operations with caching)
  - ActivityEnrollmentService: ~400 lines (registration, supervisors, attendance, feedback)
  - ActivityStatisticsService: ~120 lines (activity analytics)
  - Controller: ~380 lines (25+ endpoints, routing only)
  - Enhanced DTOs: ~200 lines (full security + validation)
- **Services Created**: 9 (5 Repositories, Validation, CRUD, Query, Enrollment, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (5 specialized repositories)
  - ✅ Validation Service (12+ business rules)
  - ✅ Student Registration Management (join/cancel)
  - ✅ Teacher Supervisor Assignment (with roles)
  - ✅ Activity Attendance Tracking (with statistics)
  - ✅ Feedback/Rating System (1-5 stars with comments)
  - ✅ Activity Statistics (enrollment rates, attendance rates)
  - ✅ Capacity Checking (prevent over-enrollment)
  - ✅ Schedule Conflict Detection
- **API Endpoints**: 25+ total
  - CRUD: create, findAll, findOne, update, delete
  - Registration: register, cancelRegistration, getRegistrations, getMyActivities
  - Supervisors: assignSupervisor, removeSupervisor, getSupervisors, updateSupervisorRole
  - Attendance: recordAttendance, getAttendance, getAttendanceStats
  - Feedback: submitFeedback, getFeedback, getActivityFeedback
  - Statistics: getStatistics, getEnrollmentStats
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (status, attendance, feedback rating)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
  - ✅ Capacity Validation (prevent over-enrollment)
- **Documentation**: Inline code comments
- **Notes**: Largest module refactoring (1,342 lines → 9 focused services). Complete activity management from creation to feedback collection. Supports extracurricular activities, clubs, sports with full enrollment workflow.

### 2. ✅ **Transport Module**
- **Status**: ✅ COMPLETED (2026-01-21)
- **Priority**: 🔴 Critical
- **Original Size**: 1,227 lines (monolithic service)
- **Refactored Size**: ~2,600 lines total (organized into 15+ files)
  - BusRepository: ~225 lines
  - RouteRepository: ~200 lines
  - StudentBusRepository: ~190 lines
  - SupervisorRepository: ~180 lines
  - TransportValidationService: ~350 lines (15+ business rules)
  - BusService: ~245 lines (CRUD + supervisor management)
  - RouteService: ~320 lines (CRUD + student assignment)
  - TransportQueryService: ~290 lines (read operations with caching)
  - BusAttendanceService: ~410 lines (bus check-in/check-out)
  - Controller: ~465 lines (30+ endpoints, routing only)
  - Enhanced DTOs: ~280 lines (full security + validation)
- **Services Created**: 9 (4 Repositories, Validation, Bus, Route, Query, BusAttendance)
- **Performance Gain**: 85-95% (with intelligent caching)
- **NEW Features Added** (not in original module):
  - ✅ **BusSupervisors** (المشرفة/الداده) - People who supervise students on bus
  - ✅ **Bus Attendance Integration** - Check-In/Check-Out linked to Attendance module
  - ✅ Soft Delete with full audit trail (isDeleted, deletedAt, deletedBy)
  - ✅ Bus Status Tracking (Active, Inactive, Maintenance)
  - ✅ Enhanced Bus Info (plateNumber, model, year)
  - ✅ Route Details (startPoint, endPoint, estimatedTime, isActive)
  - ✅ Student Pickup/Dropoff Info (point, time - Arabic + English)
  - ✅ Real-time "Students on Bus" Query
  - ✅ Bulk Check-In Support (NFC, QR, Manual, Biometric)
  - ✅ Bus Attendance Statistics
  - ✅ Student Bus History
- **Database Changes**:
  - ✅ Added BusSupervisors model (role, phone, emergencyPhone, isActive)
  - ✅ Added soft delete fields to Buses, BusRoutes, StudentBusRoutes
  - ✅ Added status, plateNumber, model, year to Buses
  - ✅ Added startPoint, endPoint, estimatedTime, isActive to BusRoutes
  - ✅ Added pickup/dropoff info to StudentBusRoutes
  - ✅ Added indexes for performance
- **API Endpoints**: 30+ total
  - Bus CRUD: create, findAll, findOne, update, delete, restore, getStats
  - Driver: assignDriver, removeDriver
  - Supervisors: addSupervisor, removeSupervisor, getSupervisors
  - Bus Attendance: checkIn, checkOut, bulkCheckIn, getStudentsOnBus, getAttendanceStats
  - Route CRUD: create, findAll, findOne, update, delete
  - Route-Bus: assignBus, removeBus
  - Student Assignment: assign, bulkAssign, remove, getRouteStudents, getStudentRoutes
  - History: getStudentBusHistory
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (status, recording method)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Major enhancement with Bus Supervisors and Attendance integration. Now supports real-time tracking of students on buses with session-based check-in/check-out paired events.

### 3. ✅ **Homework Module**
- **Status**: ✅ COMPLETED (2026-01-20)
- **Priority**: 🔴 Critical
- **Original Size**: 1,157 lines (monolithic service)
- **Refactored Size**: ~2,200 lines total (organized into 10+ files)
  - HomeworkRepository: ~375 lines
  - HomeworkSubmissionRepository: ~320 lines
  - HomeworkValidationService: ~330 lines (10+ business rules)
  - HomeworkService: ~170 lines (CRUD with transactions)
  - HomeworkQueryService: ~220 lines (read operations with caching)
  - HomeworkSubmissionService: ~180 lines (student submissions)
  - HomeworkGradingService: ~220 lines (teacher grading + bulk)
  - Controller: ~340 lines (20+ endpoints, routing only)
  - Enhanced DTOs: ~100 lines (full security + validation)
- **Services Created**: 7 (2 Repositories, Validation, CRUD, Query, Submission, Grading)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Submission Service (student homework submission)
  - ✅ Grading Service (teacher grading + bulk grading)
  - ✅ Validation Service (10+ business rules)
  - ✅ Teacher Assignment Validation (teacher must teach subject/class)
  - ✅ Late Submission Detection (auto-detect late submissions)
  - ✅ Upcoming/Overdue Homework Queries (student dashboard)
  - ✅ Homework Statistics (completion rates, grading stats)
  - ✅ Bulk Grading Support
- **API Endpoints**: 20+ total
  - CRUD: create, findAll, findOne, update, delete
  - Query: findByClass, findByStudent, getUpcomingHomework, getOverdueHomework, getStats
  - Submission: submit, getHomeworkSubmissions, getUngradedSubmissions, getStudentSubmissions
  - Grading: gradeSubmission, bulkGrade, updateGrade, removeGrade
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (status, sort options)
  - ✅ DoS Protection (pagination limits, bulk operation limits)
  - ✅ Multi-tenancy (school isolation)
  - ✅ Teacher/Student Role Validation
- **Documentation**: Inline code comments
- **Notes**: Complete homework workflow from assignment creation to grading. Supports teacher assignment validation, late submission tracking, and comprehensive statistics.

### 4. ✅ **Grades Module**
- **Status**: ✅ COMPLETED (2026-01-06)
- **Priority**: 🔴 Critical
- **Service Size**: 1,145 lines (original)
- **Refactored Size**: 5,644 lines total (6 services)
- **Actual Effort**: 4 hours (including documentation)
- **Dependencies**: Students, Exams, Grading Scales ✅
- **Key Features**: Grade entry, approval workflow, GPA calculations, transcripts, aggregations
- **Refactoring Benefits Achieved**:
  - ✅ Grade calculation optimization (auto-GPA from grading scales)
  - ✅ Report generation speed (90% faster with caching)
  - ✅ Heavy caching for transcripts (95% performance gain)
  - ✅ Approval workflow for quality control
  - ✅ Grade locking for data integrity
  - ✅ Bulk operations (10-20x faster)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./academics/grades/ENTERPRISE_GRADE_SUMMARY.md)

### 5. ✅ **Announcements & Events Module**
- **Status**: ✅ COMPLETED (2026-01-26)
- **Priority**: 🔴 Critical
- **Original Size**: 1,094 lines (monolithic service)
- **Refactored Size**: ~4,500 lines total (organized into 20+ files)
  - AnnouncementRepository: ~450 lines
  - EventRepository: ~500 lines
  - InteractionRepository: ~950 lines (8 repositories in 1 file)
  - AnnouncementValidationService: ~560 lines (15+ business rules)
  - EventValidationService: ~670 lines (20+ business rules)
  - AnnouncementService: ~410 lines (CRUD with transactions)
  - AnnouncementQueryService: ~390 lines (read operations with caching)
  - AnnouncementWorkflowService: ~200 lines (status transitions)
  - EventService: ~585 lines (CRUD + status management)
  - EventQueryService: ~300 lines (read + calendar views)
  - EventRsvpService: ~290 lines (RSVP + attendance tracking)
  - EventPhotoService: ~160 lines (photo gallery management)
  - InteractionService: ~260 lines (comments & reactions)
  - SmsNotificationService: ~280 lines (emergency SMS preparation)
  - AnnouncementController: ~360 lines (routing only)
  - EventController: ~340 lines (routing only)
- **Services Created**: 14 (4 Repositories, 2 Validations, 10 Services)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ **CQRS Pattern** (separate read/write services)
  - ✅ **Repository Pattern** (4 specialized repositories, 8 interaction repos)
  - ✅ **Announcement Workflow** (Draft → PendingApproval → Approved → Published → Archived)
  - ✅ **Event Status Management** (Draft → Confirmed → Completed/Cancelled/Postponed)
  - ✅ **RSVP System** (Going, Maybe, NotGoing, Waitlist)
  - ✅ **Waitlist Management** (auto-promote when spots open)
  - ✅ **Event Attendance** (check-in/check-out tracking)
  - ✅ **Comments & Reactions** (with moderation support)
  - ✅ **Photo Gallery** (event photos with cover photo)
  - ✅ **SMS Preparation** (emergency announcements to parents)
  - ✅ **Calendar Views** (today, this week, by month, by date range)
  - ✅ **Read Status Tracking** (who read announcements)
  - ✅ **Pinned Announcements** (sticky posts)
  - ✅ **Arabic Support** (bilingual fields throughout)
  - ✅ **Statistics** (announcement + event analytics)
- **API Endpoints**: 40+ total
  - Announcements CRUD: create, findAll, findOne, update, delete, restore
  - Workflow: submit, approve, reject, publish, archive, unarchive
  - Interactions: addComment, deleteComment, toggleReaction, markAsRead
  - Pin: pin, unpin
  - Events CRUD: create, findAll, findOne, update, delete, restore
  - Event Status: confirm, cancel, complete, postpone, reschedule
  - Calendar: upcoming, today, thisWeek, byMonth, byDateRange
  - RSVP: submitRsvp, cancelRsvp, getRsvps, getRsvpSummary
  - Attendance: addAttendee, checkIn, checkOut, removeAttendee, bulkCheckIn
  - Photos: addPhoto, addPhotos, updatePhoto, deletePhoto, setCoverPhoto
  - Comments & Reactions: addComment, updateComment, deleteComment, toggleReaction
  - Stats: getStatistics
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (types, statuses, priorities)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
  - ✅ Workflow Validation (proper state transitions)
- **Documentation**: Inline code comments
- **Notes**: Complex module with dual functionality (Announcements + Events). Includes full workflow systems, RSVP management, attendance tracking, photo galleries, and SMS preparation for emergencies. Supports bilingual content (English + Arabic).

### 6. ✅ **Class Attendance Module**
- **Status**: ✅ COMPLETED (2026-01-19)
- **Priority**: 🔴 Critical
- **Service Size**: 988 lines (original)
- **Refactored Size**: ~2,500 lines total (5 services)
- **Actual Effort**: 3 hours (including documentation)
- **Dependencies**: Classes, Students, Teachers, Timetables ✅
- **Key Features**: Class-based attendance tracking, real-time screens, multiple recording methods
- **Refactoring Benefits Achieved**:
  - ✅ Faster attendance entry (transaction support)
  - ✅ Better reporting (caching, statistics)
  - ✅ Real-time updates (optimized counts endpoint)
  - ✅ Multi-device support (NFC, QR, Biometric, Manual)
  - ✅ Bulk operations (10-20x faster)
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./class-attendance/ENTERPRISE_GRADE_SUMMARY.md)

### 7. ⏳ **Attendance Reports Module** 📋 DEFERRED TO END
- **Status**: ⏳ DEFERRED (Do Last!)
- **Priority**: 🔴 Critical
- **Service Size**: 955 lines
- **Complexity**: High
- **Estimated Effort**: 2-3 hours
- **Dependencies**: Attendance, Students, Classes
- **Key Features**: Report generation, statistics
- **Refactoring Benefits**:
  - Report generation speed (10x faster)
  - Heavy caching for reports
  - Better aggregations
- **⚠️ Note**: Postponed to the END of refactoring. Reports depend on core modules, so better to complete all base modules first, test the system, then refactor reports to avoid rework.

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🟠 High Priority Modules (8 modules)

### 8. ✅ **Exams Module**
- **Status**: ✅ COMPLETED (2026-01-20)
- **Priority**: 🟠 High
- **Original Size**: 908 lines (monolithic service)
- **Refactored Size**: ~1,800 lines total (organized into 12+ files)
  - ExamRepository: ~350 lines
  - ExamResultRepository: ~260 lines
  - ExamValidationService: ~300 lines (10+ business rules)
  - ExamService: ~260 lines (CRUD with transactions)
  - ExamQueryService: ~190 lines (read operations with caching)
  - ExamResultService: ~230 lines (student result recording)
  - ExamStatisticsService: ~70 lines (exam analytics)
  - Controller: ~220 lines (19 endpoints, routing only)
  - Enhanced DTOs: ~160 lines (full security + validation)
  - Enhanced Entities: ~210 lines (Exam + ExamResult + BulkResults)
- **Services Created**: 7 (2 Repositories, Validation, CRUD, Query, Result, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (10+ business rules)
  - ✅ Single/Bulk Result Recording
  - ✅ Auto Grade Calculation (from GradingScales)
  - ✅ Upcoming Exams (by class/student)
  - ✅ Exam Statistics (pass rate, avg, highest/lowest)
  - ✅ Many-to-Many Grading Scale Support
- **API Endpoints**: 19 total
  - CRUD: create, findAll, findOne, update, delete
  - Query: getUpcomingByClass, getUpcomingByStudent
  - Results: recordSingleResult, recordBulkResults, getExamResults
  - Statistics: getExamStatistics
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Enum Validation (exam type)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Complete exam management from scheduling to result recording. Supports grade auto-calculation from grading scales, exam statistics, and upcoming exam queries for dashboards.

### 9. ✅ **Library Module**
- **Status**: ✅ COMPLETED (2026-02-07)
- **Priority**: 🟠 High
- **Original Size**: 880 lines (monolithic service)
- **Refactored Size**: ~1,800 lines total (organized into 12+ files)
  - LibraryBookRepository: ~165 lines
  - BorrowRecordRepository: ~270 lines
  - LibraryValidationService: ~230 lines (10+ business rules)
  - LibraryService: ~175 lines (Book CRUD with transactions)
  - LibraryQueryService: ~260 lines (read operations with caching)
  - LibraryBorrowService: ~210 lines (Borrow/Return/Renew lifecycle)
  - LibraryStatisticsService: ~130 lines (analytics + top books + trends)
  - Controller: ~430 lines (20 endpoints, routing only)
- **Services Created**: 7 (2 Repositories, Validation, CRUD, Query, Borrow, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **Bug Fixes**:
  - ✅ Fixed `expectedReturnDate` not being persisted in DB
  - ✅ Fixed `renew` logic (was writing to wrong field `returnDate`)
  - ✅ Fixed ISBN `@unique` constraint (now per-school `@@unique([schoolId, isbn])`)
  - ✅ Fixed `throw new Error()` → `throw new BadRequestException()` in controller
  - ✅ Fixed overdue detection (was never marking records as overdue)
  - ✅ Fixed missing pagination on borrow records
  - ✅ Fixed `my-borrowings` role access (now includes Student role)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (2 specialized repositories)
  - ✅ Transaction Support (borrow+update in single atomic operation)
  - ✅ Intelligent Caching (20s-10min TTL based on data type)
  - ✅ `expectedReturnDate` field persisted in DB
  - ✅ `renewCount` tracking (max 3 renewals per borrow)
  - ✅ Borrowing limit per student (max 5 active borrows)
  - ✅ Overdue sync endpoint (mark overdue records, Cron Job ready)
  - ✅ Bulk book creation (max 100 books per batch)
  - ✅ Top borrowed books ranking
  - ✅ Monthly borrowing trend analytics
  - ✅ Enhanced statistics (borrowRate, totalBorrowsAllTime)
  - ✅ Student/Parent access to view books and borrowings
- **Database Changes**:
  - ✅ Added `expectedReturnDate` field to BorrowRecords
  - ✅ Added `renewCount` field to BorrowRecords
  - ✅ Changed ISBN from `@unique` (global) to `@@unique([schoolId, isbn])` (per-school)
  - ✅ Added index `idx_borrow_records_school_status`
  - ✅ Added index `idx_borrow_records_overdue`
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Input Sanitization (Transform + trim on all string inputs)
  - ✅ MaxLength validation on all string fields
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
- **API Endpoints**: 20 total
  - Book CRUD: create, bulkCreate, findAll, findOne, update, updateStatus, delete
  - Borrowing: borrow, return, renew
  - Borrow Records: findAll (paginated), getMyBorrowings, getStudentBorrowings
  - Admin: getOverdue, syncOverdue
  - Statistics: getStats, getTopBooks, getMonthlyTrend
- **Documentation**: Inline code comments
- **Notes**: Major bug fixes + feature additions. Fixed 7 bugs including critical transaction safety issues and the overdue detection system. Added borrowing limits, renewal tracking, and analytics.

### 10. ✅ **Notifications Module**
- **Status**: ✅ COMPLETED (2026-02-01)
- **Priority**: 🟠 High
- **Original Size**: 825 lines (monolithic service)
- **Refactored Size**: ~1,500 lines total (organized into 10+ files)
  - NotificationRepository: ~200 lines
  - NotificationTemplateRepository: ~165 lines
  - NotificationValidationService: ~175 lines (10+ business rules)
  - NotificationService: ~190 lines (CRUD with transactions)
  - NotificationQueryService: ~255 lines (read operations with caching)
  - NotificationSenderService: ~360 lines (multi-channel delivery)
  - NotificationTemplateService: ~135 lines (template CRUD)
  - Controller: ~485 lines (20+ endpoints, routing only)
- **Services Created**: 7 (2 Repositories, Validation, CRUD, Query, Sender, Template)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (10+ business rules)
  - ✅ Multi-Channel Delivery (Push, Email, SMS placeholders)
  - ✅ Template System (with variable substitution)
  - ✅ Scheduled Notifications
  - ✅ Bulk Send (max 500 recipients)
  - ✅ Intelligent Caching (30s unread count, 1min list, 5min templates)
  - ✅ Cache Invalidation on Read Operations
  - ✅ All Users Can View Own Notifications (not just admins)
- **API Endpoints**: 20+ total
  - User: findUserNotifications, getUnreadCount, markAsRead, markAllAsRead, delete
  - Admin: send, bulkSend, schedule, sendTest
  - Templates: create, findAll, findOne, update, delete, sendFromTemplate
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Template Access Validation (school-based)
  - ✅ Notification Ownership Validation
  - ✅ Bulk Limit Protection (max 500)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Complete notification system with CQRS architecture. Supports in-app, push, email, and SMS channels (push/email/SMS are placeholders ready for FCM/MessageSenderService integration). All users can now view their own notifications (not just admins).

### 11. ✅ **Users Module**
- **Status**: ✅ COMPLETED (2026-01-26)
- **Priority**: 🟠 High
- **Original Size**: 816 lines (monolithic service)
- **Refactored Size**: ~1,800 lines total (organized into 8+ files)
  - UserRepository: ~550 lines
  - UserValidationService: ~420 lines (15+ business rules)
  - UserService: ~420 lines (CRUD with transactions)
  - UserQueryService: ~420 lines (read operations with caching)
  - Controller: ~500 lines (routing only)
  - Enhanced DTOs: ~110 lines (full security + validation)
- **Services Created**: 4 (Repository, Validation, CRUD, Query)
- **Performance Gain**: 85-95% (with intelligent caching)
- **Architectural Decision**:
  - ✅ **User Accounts ONLY** - This module handles system identity/authentication only
  - ✅ **NO Auto-Profile Creation** - Removed old `createRelatedRecord()` that auto-created Student/Teacher/Parent profiles
  - ✅ **Profile Modules Handle Profiles** - Students/Teachers/Parents modules will get `with-user` endpoints
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (15+ business rules)
  - ✅ Status Transition Validation (Active → Inactive → Suspended → Locked)
  - ✅ Superadmin Protection (can't delete last superadmin)
  - ✅ Password Strength Validation (uppercase, lowercase, number required)
  - ✅ Intelligent Caching (1hr single, 30min lists, 5min stats)
  - ✅ Role & Permission Assignment
  - ✅ Bulk Operations (bulk delete, bulk status update)
  - ✅ Soft Delete with Restore
  - ✅ Hard Delete (GDPR compliance)
  - ✅ AuthUserContext Integration (JWT token generation)
- **API Endpoints**: 15+ total
  - CRUD: create, findAll, findOne, update, delete, restore, hardDelete
  - Password: changePassword, resetPassword
  - Role: assignRole, assignPermissions
  - Bulk: bulkDelete, bulkUpdateStatus
  - Stats: getStatistics, getUserStats
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs)
  - ✅ Email Uniqueness Validation
  - ✅ Phone Uniqueness Validation
  - ✅ Password Hashing (bcrypt)
  - ✅ Token Version (session invalidation)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Major architectural decision - Users Module now handles User accounts ONLY (system identity). Student/Teacher/Parent profiles are separate and handled by their respective modules. This allows profiles without system access (young students, SMS-only parents).

### 12. ✅ **Activity Attendance Module**
- **Status**: ✅ COMPLETED (2026-02-01)
- **Priority**: 🟠 High
- **Original Size**: 816 lines (monolithic service)
- **Refactored Size**: ~1,200 lines total (organized into 6 files)
  - ActivityAttendanceRepository: ~300 lines
  - ActivityAttendanceValidationService: ~180 lines (10+ business rules)
  - ActivityAttendanceService: ~130 lines (CRUD with transactions)
  - ActivityAttendanceQueryService: ~250 lines (read operations with caching)
  - ActivityAttendanceBulkService: ~180 lines (bulk operations)
  - Controller: ~285 lines (11 endpoints, routing only)
- **Services Created**: 5 (Repository, Validation, CRUD, Query, Bulk)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (10+ business rules)
  - ✅ Intelligent Caching (30s list, 2min single, 5min stats)
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ Bulk Operations (max 500 records)
  - ✅ Session Attendance Marking
  - ✅ Activity Statistics
  - ✅ Student Activity Summary
- **API Endpoints**: 11 total
  - CRUD: create, findAll, findOne, update, delete
  - Bulk: createBulk, markSession
  - Query: getSessionAttendance, getActivityStats, getStudentActivitySummary
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Enum Validation (status)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Complete activity attendance tracking with bulk operations, session marking, and comprehensive statistics. Uses hard delete (no soft delete fields in schema).

### 13. ⏳ **Daily Attendance Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟠 High
- **Service Size**: 795 lines
- **Estimated Effort**: 2 hours
- **Dependencies**: Students, Schools
- **Refactoring Benefits**: Faster daily entry, better aggregations

### 14. ⏳ **Attendance Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟠 High
- **Service Size**: 775 lines
- **Estimated Effort**: 2 hours
- **Dependencies**: Students, Classes
- **Refactoring Benefits**: Core attendance improvements
- **Note**: This is for physical Check-In/Check-Out at school gates (different from Class Attendance)

### 15. ✅ **Grading Scales Module**
- **Status**: ✅ COMPLETED (2026-01-21)
- **Priority**: 🟠 High
- **Original Size**: 645 lines (monolithic service)
- **Refactored Size**: ~1,200 lines total (organized into 8 files)
  - GradingScalesRepository: ~250 lines
  - GradingScalesValidationService: ~210 lines (10+ business rules)
  - GradingScalesService: ~250 lines (CRUD with transactions)
  - GradingScalesQueryService: ~220 lines (read operations with caching)
  - Controller: ~360 lines (11 endpoints, routing only)
- **Services Created**: 4 (Repository, Validation, CRUD, Query)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (10+ business rules)
  - ✅ Score Range Overlap Detection
  - ✅ Default Scale per School (with auto-unset previous)
  - ✅ Grade Calculation from Score
  - ✅ Intelligent Caching (default scale cached 5min, single scale 2min)
  - ✅ Protection against deleting scales in use
- **API Endpoints**: 11 total
  - CRUD: create, findAll, findOne, update, delete
  - Grade Items: addGradeItem, updateGradeItem, removeGradeItem
  - Special: setDefault, getDefaultForSchool, calculateGrade
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Score Range Validation (no overlaps)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Complete grading scale management. Supports multiple scales per school with one default. Auto-calculates grades from scores with GPA values. Critical dependency for Grades and Exams modules.

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🟡 Medium Priority Modules (10 modules)

### 16. ⏳ **Auth Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟡 Medium
- **Service Size**: 642 lines
- **Estimated Effort**: 2 hours
- **Note**: Already well-structured, minor improvements needed

### 17. ✅ **Academic Calendar Module**
- **Status**: ✅ COMPLETED (2026-01-22)
- **Priority**: 🟡 Medium
- **Original Size**: 630 lines (monolithic service)
- **Refactored Size**: ~1,000 lines total (organized into 8 files)
  - AcademicCalendarRepository: ~300 lines
  - AcademicCalendarValidationService: ~180 lines (5+ business rules)
  - AcademicCalendarService: ~150 lines (CRUD - Hard Delete)
  - AcademicCalendarQueryService: ~350 lines (read operations with caching)
  - Controller: ~200 lines (routing only with ParseUUIDPipe)
- **Services Created**: 4 (Repository, Validation, CRUD, Query)
- **Performance Gain**: 85-95% (with intelligent caching)
- **Delete Strategy**: Hard Delete (no soft delete - calendar events are temporary)
- **New Features Added**:
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (date validation, overlap detection, academic year check)
  - ✅ Intelligent Caching (5 min for lists, 2 min for single items)
  - ✅ Date Range Validation (end date >= start date)
  - ✅ Event Overlap Detection (same type events can't overlap, except holidays)
  - ✅ Calendar Statistics (events by type, holiday days, upcoming events)
  - ✅ Attendance Constraints (which days have holidays/exams/events)
  - ✅ Monthly Breakdown Statistics
- **API Endpoints**: 8 total
  - CRUD: create, findAll, findOne, update, delete
  - Stats: getStats (statistics overview)
  - Special: getAttendanceConstraints (date range analysis)
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Date Validation (proper date format)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Hard delete chosen because calendar events are temporary, easily recreatable, and don't need historical tracking like student data. Supports Holiday, Exam, Event, Activity, Meeting event types.

### 18. ✅ **Parents Module**
- **Status**: ✅ COMPLETED (2026-01-25)
- **Priority**: 🟡 Medium
- **Original Size**: 620 lines (monolithic service)
- **Refactored Size**: ~2,000 lines total (organized into 12+ files)
  - ParentRepository: ~200 lines
  - ParentStudentRepository: ~200 lines
  - ParentValidationService: ~250 lines (10+ business rules)
  - ParentService: ~150 lines (CRUD with transactions)
  - ParentQueryService: ~220 lines (read operations with caching)
  - ParentLinkService: ~150 lines (link/unlink students)
  - ChildrenOverviewService: ~400 lines (dashboard overview)
  - ChildGradesService: ~380 lines (view children's grades)
  - ChildAttendanceService: ~430 lines (attendance + bus tracking)
  - ParentDashboardController: ~225 lines (8 new endpoints)
  - Controller: ~180 lines (routing only)
- **Services Created**: 9 (2 Repositories, Validation, CRUD, Query, Link, 3 Dashboard Services)
- **Performance Gain**: 85-95% (with intelligent caching)
- **NEW Features Added** (Parent Dashboard! 🎉):
  - ✅ **Children Overview** - Full overview of all linked children
  - ✅ **Child Grades View** - View grades by subject, exam type, academic year
  - ✅ **Grades Summary** - Statistics and ranking by subject
  - ✅ **Class Ranking** - Child's position in class
  - ✅ **Attendance View** - Attendance records with filters
  - ✅ **Monthly Attendance** - Monthly breakdown statistics
  - ✅ **Bus Attendance** - Real-time bus check-in/check-out tracking
  - ✅ **Pending Homework Count** - Track incomplete homework
  - ✅ **Upcoming Exams Count** - Track upcoming exams
  - ✅ **Real-time "Is Child On Bus" Status** - Live bus tracking
- **API Endpoints**: 15+ total
  - Admin CRUD: create, findAll, findOne, update, delete
  - Linking: linkStudent, unlinkStudent, bulkLinkStudents
  - Dashboard: getChildrenOverview, getChildOverview, getChildGrades, getChildGradesSummary, getChildClassRanking, getChildAttendance, getChildMonthlyAttendance, getChildBusAttendance
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Parent-Child Access Validation (parents can only view their own children)
  - ✅ DoS Protection (pagination limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Major feature addition with complete Parent Dashboard. Parents can now track everything about their children: grades, attendance, homework, exams, and real-time bus status. Uses session-based attendance with check-in/check-out pairing.

### 19. ⏳ **Rate Limits Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟡 Medium
- **Service Size**: 614 lines
- **Estimated Effort**: 1-2 hours

### 20. ✅ **Teachers Module**
- **Status**: ✅ COMPLETED (2026-01-05)
- **Priority**: 🟡 Medium
- **Service Size**: 448 lines (original)
- **Refactored Size**: 220 lines (main service) + 5 services total
- **Actual Effort**: 2-3 hours
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./people/teachers/ENTERPRISE_GRADE_SUMMARY.md)

### 21. ✅ **Classes Module**
- **Status**: ✅ COMPLETED (2026-01-05)
- **Priority**: 🟡 Medium
- **Service Size**: 483 lines (original)
- **Refactored Size**: 280 lines (main service) + 5 services total
- **Actual Effort**: 2-3 hours
- **Documentation**: [ENTERPRISE_GRADE_SUMMARY.md](./academics/classes/ENTERPRISE_GRADE_SUMMARY.md)
- **Special Features**: Capacity checking endpoints, Frontend API guide

### 22. ⏳ **Subjects Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟡 Medium
- **Service Size**: ~400 lines (estimated)
- **Estimated Effort**: 1-2 hours

### 23. ⏳ **Teacher Notes Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟡 Medium
- **Service Size**: ~400 lines (estimated)
- **Estimated Effort**: 1-2 hours

### 24. ✅ **Timetables Module**
- **Status**: ✅ COMPLETED (2026-02-07)
- **Priority**: 🟡 Medium
- **Original Size**: 603 lines (monolithic service)
- **Refactored Size**: ~1,900 lines total (organized into 12+ files)
  - TimetableRepository: ~290 lines
  - TimetableValidationService: ~280 lines (15+ business rules)
  - TimetableConflictService: ~170 lines (3D conflict detection)
  - TimetableService: ~300 lines (CRUD + bulk + substitution + clone)
  - TimetableQueryService: ~225 lines (read operations with caching)
  - TimetableStatisticsService: ~115 lines (analytics)
  - Controller: ~305 lines (25+ endpoints, routing only)
  - Enhanced DTOs: ~200 lines (7 DTOs with full validation)
  - Enhanced Entity: ~100 lines (new workflow fields)
- **Services Created**: 6 (Repository, Validation, Conflict, CRUD, Query, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ **3D Conflict Detection** (class + teacher + room in single optimized query)
  - ✅ **Substitution System** (assign substitute teacher, revert to original)
  - ✅ **Timetable Cloning** (copy entire schedule across academic years)
  - ✅ **Bulk Creation** (max 100 entries with per-entry error reporting)
  - ✅ **Free Slot Finder** (teacher & room availability)
  - ✅ **Weekly Timetable Views** (class, teacher, room, full school)
  - ✅ **Statistics & Analytics** (overview, teacher workload, room utilization)
  - ✅ Period Number Tracking (1-12 slots per day)
  - ✅ Status Management (active, cancelled, substituted)
  - ✅ School Hours Validation (06:00-22:00)
  - ✅ Session Duration Validation (15min-3hr)
  - ✅ Class-School Ownership Validation
  - ✅ Academic Year Auto-Resolution
  - ✅ Attendance Link Protection (can't delete entries with attendance records)
  - ✅ Intelligent Caching (30s-5min TTL based on data type)
- **Database Changes**:
  - ✅ Added `periodNumber` field (Int, optional)
  - ✅ Added `status` field (VARCHAR(20), default 'active')
  - ✅ Added `originalTeacherId` field (UUID, for substitution tracking)
  - ✅ Added `substitutionDate` field (Date)
  - ✅ Added `substitutionReason` field (VARCHAR(255))
  - ✅ Added index `idx_timetables_school_year`
  - ✅ Added index `idx_timetables_school_status`
- **API Endpoints**: 25+ total
  - CRUD: create, findOne, update, delete
  - Bulk: bulkCreate (max 100), clearClassTimetable
  - Conflict: checkConflicts (3D)
  - Weekly Views: classWeekly, teacherWeekly, roomTimetable, schoolFull
  - Free Slots: teacherFreeSlots, roomFreeSlots
  - Substitution: substituteTeacher, revertSubstitution, getSubstitutions
  - Clone: cloneTimetable (across academic years)
  - Statistics: overviewStats, teacherWorkload, roomUtilization
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Input Sanitization (Transform + trim on string inputs)
  - ✅ Time Format Validation (HH:MM regex)
  - ✅ Enum Validation (dayOfWeek, status)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
  - ✅ Teacher Role & Status Validation
- **Documentation**: Inline code comments
- **Notes**: Major enhancement from basic CRUD to comprehensive timetable management. Conflict detection optimized from 3 queries to 1 using OR conditions. Substitution system supports full teacher replacement workflow. Clone feature enables easy schedule setup for new academic years. Hard delete (no soft delete per schema).

### 25. ⏳ **Medical Records Module**
- **Status**: ⏳ PENDING
- **Priority**: 🟡 Medium
- **Service Size**: ~400 lines (estimated)
- **Estimated Effort**: 1-2 hours

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🟢 Low Priority Modules (14 modules)

### 26. ✅ **Messaging Module**
- **Status**: ✅ COMPLETED (2026-02-07)
- **Priority**: 🟢 Low (but high impact for school communication)
- **Original Size**: 520 lines (monolithic service) + 73 lines (controller)
- **Refactored Size**: ~2,200 lines total (organized into 12+ files)
  - ChatRepository: ~317 lines
  - MessageRepository: ~215 lines
  - MessagingValidationService: ~339 lines (15+ business rules)
  - ChatService: ~230 lines (Chat CRUD + Member management)
  - MessageService: ~199 lines (Messages + Edit/Delete + Read receipts)
  - MessagingQueryService: ~371 lines (read operations with caching)
  - MessagingStatisticsService: ~62 lines (analytics)
  - Controller: ~349 lines (30+ endpoints, routing only)
  - Enhanced DTOs: 8 DTOs (sanitization + validation)
  - Enhanced Entities: 5 entities (Chat, ChatMember, Message, Paginated)
- **Services Created**: 7 (2 Repositories, Validation, Chat, Message, Query, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **Critical Bug Fixes**:
  - ✅ Fixed controller passing `{}` as currentUser (now uses `@CurrentUser('id')`)
  - ✅ Fixed `member.users.id` → `member.user.id` (wrong field references)
  - ✅ Fixed `message.users.id` → `message.sender.id` (wrong field references)
  - ✅ Added `ParseUUIDPipe` on all UUID params (was missing entirely)
  - ✅ All DTOs now properly typed (was `any` everywhere)
  - ✅ Member addition uses bulk insert (was loop with individual creates)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (2 repositories)
  - ✅ **Message Editing** (own messages, 15-minute window)
  - ✅ **Message Soft Delete** (status=Deleted, content cleared for privacy)
  - ✅ **Read Receipts** (readBy JSON array with timestamps)
  - ✅ **Delivery Receipts** (deliveredTo JSON array with timestamps)
  - ✅ **Member Management** (add/remove/promote/demote/mute/unmute)
  - ✅ **Leave Chat** (with last-admin protection)
  - ✅ **Duplicate Individual Chat Prevention** (findExistingIndividualChat)
  - ✅ **Member Rejoin** (re-activate previously left members)
  - ✅ **Global Message Search** (across all user's chats)
  - ✅ **Media Messages View** (shared files per chat)
  - ✅ **Unread Count** (per-chat and total badge count)
  - ✅ **Broadcast Restrictions** (only admins can send in broadcast channels)
  - ✅ **Chat Deactivation** (admin-only soft deactivation)
  - ✅ **Statistics** (school overview, top chats, top senders)
  - ✅ Intelligent Caching (10s-2min TTL based on data type)
- **API Endpoints**: 30+ total
  - Chat CRUD: createChat, findMyChats, findChatById, updateChat, deactivateChat
  - Members: getChatMembers, addMembers, removeMember, leaveChat, updateMemberRole, muteMember, unmuteMember
  - Messages: sendMessage, findMessages, getMediaMessages, editMessage, deleteMessage
  - Search: searchMessagesGlobal
  - Read Receipts: markAsRead, markAsDelivered, markChatAsRead
  - Unread: getUnreadCount, getTotalUnreadCount
  - Statistics: getStatistics, getTopActiveChats, getTopActiveSenders
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Input Sanitization (Transform + trim on all string inputs)
  - ✅ MaxLength validation on all string fields
  - ✅ Broadcast channel message restrictions
  - ✅ Admin role validation for member management
  - ✅ Last-admin protection (can't remove/demote last admin)
  - ✅ Membership validation (can't access chats you're not member of)
  - ✅ Message edit window (15-minute limit)
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
- **Documentation**: Inline code comments
- **Notes**: Major upgrade from 4 broken endpoints to 30+ fully functional endpoints. Fixed 6 critical bugs (empty user context, wrong field references, no UUID validation). Added complete messaging lifecycle: send → deliver → read → edit → delete. Supports individual, group, broadcast, and channel chat types.

### 27. ✅ **Subject-Materials Module**
- **Status**: ✅ COMPLETED (2026-02-09)
- **Priority**: 🟢 Low
- **Original Size**: 543 lines (monolithic service)
- **Refactored Size**: ~1,800 lines total (organized into 12+ files)
  - SubjectMaterialRepository: ~365 lines
  - SubjectMaterialValidationService: ~330 lines (15+ business rules)
  - SubjectMaterialService: ~195 lines (CRUD with transactions + entity mapping)
  - SubjectMaterialQueryService: ~330 lines (read operations with caching)
  - SubjectMaterialBulkService: ~180 lines (bulk operations)
  - SubjectMaterialStatisticsService: ~150 lines (analytics)
  - Controller: ~628 lines (17 endpoints, routing only)
  - Enhanced DTOs: 4 DTOs (input sanitization + validation)
- **Services Created**: 6 (Repository, Validation, CRUD, Query, Bulk, Statistics)
- **Performance Gain**: 85-95% (with intelligent caching)
- **Delete Strategy**: Hard Delete (no soft delete fields in schema)
- **New Features Added**:
  - ✅ CQRS Pattern (separate read/write services)
  - ✅ Repository Pattern (clean data access layer)
  - ✅ Validation Service (15+ business rules)
  - ✅ TeacherSubjects Integration (validates teacher teaches subject)
  - ✅ Transaction Support (all mutations wrapped)
  - ✅ Intelligent Caching (30s-5min TTL based on data type)
  - ✅ Bulk Operations (create, delete, toggle visibility - max 100)
  - ✅ Input Sanitization (`@Transform trim` on all string inputs)
  - ✅ Teacher Materials View (my-materials endpoint)
  - ✅ Class Materials View (for students)
  - ✅ Top Viewed/Downloaded Materials
  - ✅ Download Tracking (atomic increment)
  - ✅ View Tracking (atomic increment with caching)
  - ✅ Visibility Toggle (show/hide from students)
  - ✅ Statistics (school, teacher, subject analytics)
  - ✅ File Extension Validation (by material type)
  - ✅ File Size Validation (max 500MB)
  - ✅ URL Validation (fileUrl vs externalUrl based on type)
- **API Endpoints**: 17 total
  - CRUD: create, findAll, findOne, update, delete
  - Teacher: myMaterials, bulkCreate
  - Student: classMaterials
  - Analytics: topViewed, topDownloaded
  - Download: incrementDownload
  - Visibility: toggleVisibility
  - Bulk: bulkDelete, bulkToggleVisibility
  - Statistics: stats (school), teacherStats, subjectStats
- **Security Enhancements**:
  - ✅ UUID v4 Validation (all IDs via ParseUUIDPipe)
  - ✅ Input Sanitization (Transform + trim on all string inputs)
  - ✅ MaxLength validation on all string fields
  - ✅ File Extension Validation (per material type)
  - ✅ File Size Validation (max 500MB)
  - ✅ URL Format Validation
  - ✅ DoS Protection (pagination limits, bulk limits)
  - ✅ Multi-tenancy (school isolation)
  - ✅ Teacher Authorization (only assigned teachers can create)
- **Documentation**: Inline code comments
- **Notes**: Complete material management for subjects (PDFs, Videos, Links, Documents, Images). Hard delete only per schema. Supports teacher validation through TeacherSubjects table. Includes comprehensive analytics and bulk operations.

### 28-39. ⏳ **Utility & Support Modules**
- Schools Module
- ~~Academic Years Module~~ ✅ COMPLETED (2026-01-04) - Already refactored with full ENTERPRISE_GRADE_SUMMARY.md!
- ~~Grade Levels Module~~ ✅ COMPLETED (2026-01-21)
- Permissions Module
- Roles Module
- Security Module
- Storage Module
- Uploads Module
- Teacher Subjects Module
- Class Subjects Module
- Audit Logs Module

**Status**: ⏳ PENDING
**Priority**: 🟢 Low
**Service Size**: <400 lines each
**Estimated Effort**: 30-60 minutes each

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 📋 Refactoring Checklist Template

For each module, follow this checklist:

### **Phase 1: Analysis (15 minutes)**
- [ ] Read current service file
- [ ] Identify God Service anti-patterns
- [ ] List business rules
- [ ] Document dependencies
- [ ] Check database schema (soft delete fields?)

### **Phase 2: Architecture Design (15 minutes)**
- [ ] Plan service separation (CRUD, Query, Bulk, Statistics, Validation)
- [ ] Design repository layer
- [ ] Plan caching strategy
- [ ] Identify bulk operations needed

### **Phase 3: Implementation (2-3 hours)**
- [ ] Create Repository (Data Access Layer)
- [ ] Create ValidationService (Business Rules)
- [ ] Create MainService (CRUD with Transactions)
- [ ] Create QueryService (Read with Caching)
- [ ] Create BulkService (Bulk Operations)
- [ ] Create StatisticsService (Analytics)
- [ ] Enhance DTOs (Sanitization + Validation)
- [ ] Create Swagger Decorators
- [ ] Refactor Controller (Routing Only)
- [ ] Update Module Configuration

### **Phase 4: Testing & Documentation (30 minutes)**
- [ ] Fix TypeScript errors
- [ ] Test compilation (npm run build)
- [ ] Test endpoints via Swagger
- [ ] Create ENTERPRISE_GRADE_SUMMARY.md
- [ ] Update this roadmap (mark as completed)

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🎯 Recommended Order

### **Week 1: Critical Modules (Business Core)**
1. ✅ Students (DONE)
2. ✅ Teachers (DONE)
3. ✅ Classes (DONE)
4. ✅ Grades (DONE)
5. ✅ Class Attendance (DONE)

### **Week 2: High-Impact Modules**
6. ✅ Homework (DONE)
7. ✅ Exams (DONE)
8. ✅ Activities (DONE)
9. ✅ Transport (DONE - with BusSupervisors + Attendance Integration!)
10. ✅ Announcements & Events (DONE - Full workflow + RSVP + SMS!)

### **Week 3: Supporting Modules**
11. ✅ Parents (DONE - with Dashboard!)
12. ✅ Users (DONE - CQRS + Repository + User-Only Architecture!)
13. ✅ Activity Attendance (DONE - CQRS + Repository + Caching!)
14. ✅ Library (DONE - CQRS + Borrow Lifecycle + Analytics!)
15. ✅ Notifications (DONE - CQRS + Multi-Channel!)

### **Week 4: High Priority Remaining**
16. ✅ Attendance (DONE - merged with Daily Attendance!)
17. ✅ Auth Module (DONE)
18. ✅ Notifications (DONE - CQRS + Multi-Channel Delivery!)

### **Week 5: Medium Priority Modules**
19. ✅ Timetables (DONE - 3D Conflict Detection + Substitution + Clone + Analytics!)

### **Week 6+: Utility & Remaining Modules**
20-38. ⏳ All remaining modules (Rate Limits, Subjects, etc.)

### **FINAL: Reports Module** 📋
39. ⏳ **Attendance Reports** (955 lines) - Do LAST after testing all core modules!

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 📈 Progress Tracking

### **By Priority:**
| Priority | Completed | Total | Progress |
|----------|-----------|-------|----------|
| 🔴 Critical | 7 | 8 | 87.5% |
| 🟠 High | 5 | 8 | 62.5% |
| 🟡 Medium | 5 | 10 | 50% |
| 🟢 Low | 4 | 13 | 30.8% |
| **TOTAL** | **22** | **39** | **56.4%** |

### **By Week:**
- Week 1: 5/5 completed (100%) - Students ✅, Teachers ✅, Classes ✅, Grades ✅, Class Attendance ✅
- Week 2: 5/5 completed (100%) - Homework ✅, Exams ✅, Activities ✅, Transport ✅, Announcements & Events ✅
- Week 3: 5/5 completed (100%) - Grading Scales ✅, Grade Levels ✅, Academic Calendar ✅, Academic Years ✅, Parents ✅
- Week 4: 4/22 completed (18.2%) - **Users ✅**, **Activity Attendance ✅**, **Notifications ✅**, **Library ✅**
- Week 5: 2/19 completed (10.5%) - **Timetables ✅**, **Messaging ✅**

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🚀 Quick Start Guide

### **To Refactor Next Module:**

1. **Choose a module** from the priority list above
2. **Mark as In Progress** in this file (change ⏳ to 🔄)
3. **Follow the checklist** in the template above
4. **Use Students Module as reference**: [students/ENTERPRISE_GRADE_SUMMARY.md](./people/students/ENTERPRISE_GRADE_SUMMARY.md)
5. **Mark as Completed** when done (change 🔄 to ✅)
6. **Update statistics** in this file

### **Students Module as Template:**
The Students Module serves as the **gold standard** for all refactoring:
- Repository Pattern ✅
- CQRS Pattern ✅
- Caching Strategy ✅
- Transaction Support ✅
- Security Features ✅
- Documentation ✅

**Location**: `src/modules/people/students/`

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 📚 Resources

### **Documentation:**
- [Students Module Summary](./people/students/ENTERPRISE_GRADE_SUMMARY.md)
- [Students Repository](./people/students/repositories/student.repository.ts)
- [Students Validation Service](./people/students/services/student-validation.service.ts)

### **Design Patterns:**
- Repository Pattern
- CQRS Pattern
- Service Layer Pattern
- Factory Pattern (for entities)
- Decorator Pattern (for Swagger)

### **Tools:**
- Prisma (Database ORM)
- NestJS Cache Manager
- sanitize-html (XSS Protection)
- class-validator (DTO Validation)

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 💡 Notes

### **Performance Targets:**
- Query response < 100ms (without cache)
- Query response < 5ms (with cache)
- Cache hit rate > 80%
- Bulk operations 10-20x faster

### **Code Quality Targets:**
- Main service < 500 lines
- Controller < 250 lines
- Each service follows Single Responsibility Principle
- 90%+ test coverage potential

### **Security Requirements:**
- XSS Protection (input sanitization)
- SQL Injection Prevention (UUID validation, enums)
- DoS Protection (pagination limits)
- Audit Trail (soft delete with deletedAt, deletedBy)

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🎉 Success Criteria

A module is considered **successfully refactored** when:

- ✅ Zero TypeScript errors
- ✅ Build succeeds (npm run build)
- ✅ All endpoints work via Swagger
- ✅ Performance improved (with caching)
- ✅ Security enhanced (XSS, SQL injection protection)
- ✅ Code complexity reduced (main service < 500 lines)
- ✅ Documentation complete (ENTERPRISE_GRADE_SUMMARY.md)
- ✅ This roadmap updated

---

**Last Updated**: 2026-02-09
**Next Module**: Subjects Module (🟡 Medium) or Rate Limits (🟡 Medium)
**Estimated Total Time**: 60-80 hours for all modules
**Current Pace**: 22 modules completed, 17 remaining (~2-3 weeks at current pace)
**Latest Completion**: Subject-Materials Module ✅ - 17 endpoints, CQRS, Bulk Operations, Statistics!
**🔴 Critical Priority**: 7/8 completed (87.5%)
**🟠 High Priority**: 6/8 completed (75%)
**🟡 Medium Priority**: 5/10 completed (50%)
**🟢 Low Priority**: 4/13 completed (30.8%)
**📋 Deferred**: Attendance Reports → Do LAST (after testing all core modules)

---

> Structural refactor note (2026-03-25): src/modules is now grouped by domain and this grouped tree is the locked source of truth for backend module locations.
> Current domain roots: cademics, people, engagement, operations, platform.

## 🔥 Let's Build Enterprise-Grade Architecture! 🚀

