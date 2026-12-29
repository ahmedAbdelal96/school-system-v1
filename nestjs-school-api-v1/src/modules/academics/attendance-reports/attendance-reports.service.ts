// @ts-nocheck
'use strict';
var __decorate =
  (this && this.__decorate) ||
  function (decorators, target, key, desc) {
    let c = arguments.length,
      r =
        c < 3
          ? target
          : desc === null
            ? (desc = Object.getOwnPropertyDescriptor(target, key))
            : desc,
      d;
    if (typeof Reflect === 'object' && typeof Reflect.decorate === 'function')
      r = Reflect.decorate(decorators, target, key, desc);
    else
      for (let i = decorators.length - 1; i >= 0; i--)
        if ((d = decorators[i]))
          r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return (c > 3 && r && Object.defineProperty(target, key, r), r);
  };
var __metadata =
  (this && this.__metadata) ||
  function (k, v) {
    if (typeof Reflect === 'object' && typeof Reflect.metadata === 'function')
      return Reflect.metadata(k, v);
  };
var AttendanceReportsService_1;
Object.defineProperty(exports, '__esModule', { value: true });
exports.AttendanceReportsService = void 0;
const common_1 = require('@nestjs/common');
const client_1 = require('@prisma/client');
const prisma_service_1 = require('../../../database/prisma/prisma.service');
const logger_service_1 = require('../../../logger/logger.service');
const dto_1 = require('./dto');
const entities_1 = require('./entities');
let AttendanceReportsService = class AttendanceReportsService {
  static {
    AttendanceReportsService_1 = this;
  }
  prisma;
  logger;
  static OVERVIEW_REPORT_KEY = 'attendance.school-overview';
  static CLASS_REPORT_KEY = 'attendance.class-summary';
  static STUDENT_REPORT_KEY = 'attendance.student-summary';
  static RISK_REPORT_KEY_PREFIX = 'attendance.risks';
  static DAILY_MOVEMENT_REPORT_KEY = 'attendance.daily-movement';
  static MAX_RANGE_DAYS = 180;
  static INCLUDED_STATUSES = [
    client_1.AttendanceStatus.Present,
    client_1.AttendanceStatus.Absent,
    client_1.AttendanceStatus.Late,
    client_1.AttendanceStatus.Excused,
  ];
  constructor(prisma, logger) {
    this.prisma = prisma;
    this.logger = logger;
    this.logger.setContext(AttendanceReportsService_1.name);
  }
  async getOverviewSummary(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeOverviewFilters(query, currentUser, currentSchoolId);
    const school = await this.getSchool(normalized.schoolId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = await this.buildOverviewSummary(normalized, school.name, records);
    return {
      metadata: this.buildOverviewMetadata(normalized),
      summary,
      alerts: this.buildOverviewAlerts(summary, normalized.threshold),
    };
  }
  async getOverviewTrend(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeOverviewFilters(query, currentUser, currentSchoolId);
    const school = await this.getSchool(normalized.schoolId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = await this.buildOverviewSummary(normalized, school.name, records);
    return {
      metadata: this.buildOverviewMetadata(normalized),
      summary,
      trend: this.buildTrend(records, normalized.timeGrain),
      alerts: this.buildOverviewAlerts(summary, normalized.threshold),
    };
  }
  async getOverviewBreakdown(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeOverviewFilters(query, currentUser, currentSchoolId);
    const school = await this.getSchool(normalized.schoolId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = await this.buildOverviewSummary(normalized, school.name, records);
    return {
      metadata: this.buildOverviewMetadata(normalized),
      summary,
      breakdown: this.buildBreakdown(records),
      alerts: this.buildOverviewAlerts(summary, normalized.threshold),
    };
  }
  async getClassSummary(classId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassFilters(
      classId,
      query,
      currentUser,
      currentSchoolId,
    );
    const classScope = await this.getClassScope(normalized.classId, normalized.schoolId);
    const [records, students] = await Promise.all([
      this.getAttendanceRecords(normalized),
      this.getClassStudentsScope(normalized.classId, normalized.schoolId, normalized.academicYearId),
    ]);
    const studentRows = this.buildClassStudentRows(students, records, normalized.threshold);
    const summary = this.buildClassSummary(classScope, normalized, records, studentRows);
    return {
      metadata: this.buildClassMetadata(normalized),
      summary,
      alerts: this.buildClassAlerts(summary, normalized.threshold),
    };
  }
  async getClassTrend(classId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassFilters(
      classId,
      query,
      currentUser,
      currentSchoolId,
    );
    const classScope = await this.getClassScope(normalized.classId, normalized.schoolId);
    const [records, students] = await Promise.all([
      this.getAttendanceRecords(normalized),
      this.getClassStudentsScope(normalized.classId, normalized.schoolId, normalized.academicYearId),
    ]);
    const studentRows = this.buildClassStudentRows(students, records, normalized.threshold);
    const summary = this.buildClassSummary(classScope, normalized, records, studentRows);
    return {
      metadata: this.buildClassMetadata(normalized),
      summary,
      trend: this.buildTrend(records, normalized.timeGrain),
      alerts: this.buildClassAlerts(summary, normalized.threshold),
    };
  }
  async getClassStudents(classId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassStudentsFilters(
      classId,
      query,
      currentUser,
      currentSchoolId,
    );
    const classScope = await this.getClassScope(normalized.classId, normalized.schoolId);
    const [records, students] = await Promise.all([
      this.getAttendanceRecords(normalized),
      this.getClassStudentsScope(normalized.classId, normalized.schoolId, normalized.academicYearId),
    ]);
    const allRows = this.buildClassStudentRows(students, records, normalized.threshold);
    const summary = this.buildClassSummary(classScope, normalized, records, allRows);
    const sortedRows = this.sortClassStudentRows(allRows, normalized.sortBy, normalized.sortOrder);
    const total = sortedRows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildClassMetadata(normalized),
      summary,
      rows: sortedRows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildClassAlerts(summary, normalized.threshold),
    };
  }
  async getStudentSummary(studentId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeStudentFilters(
      studentId,
      query,
      currentUser,
      currentSchoolId,
    );
    const studentScope = await this.getStudentScope(normalized.studentId, normalized.schoolId, normalized.academicYearId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = this.buildStudentSummary(studentScope, normalized, records);
    return {
      metadata: this.buildStudentMetadata(normalized),
      summary,
      alerts: this.buildStudentAlerts(summary, normalized.threshold),
    };
  }
  async getStudentTrend(studentId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeStudentFilters(
      studentId,
      query,
      currentUser,
      currentSchoolId,
    );
    const studentScope = await this.getStudentScope(normalized.studentId, normalized.schoolId, normalized.academicYearId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = this.buildStudentSummary(studentScope, normalized, records);
    return {
      metadata: this.buildStudentMetadata(normalized),
      summary,
      trend: this.buildTrend(records, normalized.timeGrain),
      alerts: this.buildStudentAlerts(summary, normalized.threshold),
    };
  }
  async getStudentHistory(studentId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeStudentHistoryFilters(
      studentId,
      query,
      currentUser,
      currentSchoolId,
    );
    const studentScope = await this.getStudentScope(normalized.studentId, normalized.schoolId, normalized.academicYearId);
    const records = await this.getAttendanceRecords(normalized);
    const summary = this.buildStudentSummary(studentScope, normalized, records);
    const rows = this.sortStudentHistoryRows(
      this.buildStudentHistoryRows(records),
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = rows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildStudentMetadata(normalized),
      summary,
      rows: rows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildStudentAlerts(summary, normalized.threshold),
    };
  }
  async getChronicAbsenceRisks(query, currentUser, currentSchoolId) {
    return this.getRiskList(
      entities_1.AttendanceRiskListKey.ChronicAbsence,
      query,
      currentUser,
      currentSchoolId,
    );
  }
  async getRepeatedLatenessRisks(query, currentUser, currentSchoolId) {
    return this.getRiskList(
      entities_1.AttendanceRiskListKey.FrequentLate,
      query,
      currentUser,
      currentSchoolId,
    );
  }
  async getLowAttendanceRisks(query, currentUser, currentSchoolId) {
    return this.getRiskList(
      entities_1.AttendanceRiskListKey.LowAttendance,
      query,
      currentUser,
      currentSchoolId,
    );
  }
  async getAbsenteeismAlerts(query, currentUser, currentSchoolId) {
    return this.getRiskList(
      entities_1.AttendanceRiskListKey.AbsenteeismAlerts,
      query,
      currentUser,
      currentSchoolId,
    );
  }
  async getDailyMovementSummary(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeDailyMovementFilters(
      query,
      currentUser,
      currentSchoolId,
    );
    const records = await this.getDailyMovementRecords(normalized);
    const sessions = this.groupDailyMovementSessions(records);
    const summary = this.buildDailyMovementSummary(sessions, records);
    return {
      metadata: this.buildDailyMovementMetadata(normalized),
      summary,
      alerts: this.buildDailyMovementAlerts(summary),
    };
  }
  async getDailyMovementLateArrivals(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeDailyMovementFilters(
      query,
      currentUser,
      currentSchoolId,
    );
    const records = await this.getDailyMovementRecords(normalized);
    const sessions = this.groupDailyMovementSessions(records);
    const summary = this.buildDailyMovementSummary(sessions, records);
    const rows = this.sortDailyMovementLateArrivalsRows(
      this.buildDailyMovementLateArrivalsRows(sessions),
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = rows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildDailyMovementMetadata(normalized),
      summary,
      rows: rows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildDailyMovementAlerts(summary),
    };
  }
  async getDailyMovementMissingCheckouts(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeDailyMovementFilters(
      query,
      currentUser,
      currentSchoolId,
    );
    const records = await this.getDailyMovementRecords(normalized);
    const sessions = this.groupDailyMovementSessions(records);
    const summary = this.buildDailyMovementSummary(sessions, records);
    const rows = this.sortDailyMovementMissingCheckoutsRows(
      this.buildDailyMovementMissingCheckoutRows(sessions),
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = rows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildDailyMovementMetadata(normalized),
      summary,
      rows: rows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildDailyMovementAlerts(summary),
    };
  }
  async getDailyMovementExceptions(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeDailyMovementFilters(
      query,
      currentUser,
      currentSchoolId,
    );
    const records = await this.getDailyMovementRecords(normalized);
    const sessions = this.groupDailyMovementSessions(records);
    const summary = this.buildDailyMovementSummary(sessions, records);
    const rows = this.buildDailyMovementExceptionRows(sessions, normalized.exceptionType);
    const sortedRows = this.sortDailyMovementExceptionRows(
      rows,
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = sortedRows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildDailyMovementMetadata(normalized),
      summary,
      rows: sortedRows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildDailyMovementAlerts(summary),
    };
  }
  async getRiskList(listKey, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeRiskFilters(query, currentUser, currentSchoolId);
    const records = await this.getAttendanceRecords(normalized);
    const scopedRecords = normalized.teacherScopedStudentIds
      ? records.filter((record) => normalized.teacherScopedStudentIds?.has(record.studentId))
      : records;
    const rows = this.buildRiskRows(scopedRecords, normalized, listKey);
    const sortedRows = this.sortRiskRows(rows, normalized.sortBy, normalized.sortOrder);
    const total = sortedRows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildRiskMetadata(listKey, normalized),
      summary: this.buildRiskSummary(listKey, normalized, total),
      rows: sortedRows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildRiskAlerts(listKey, total),
    };
  }
  async normalizeOverviewFilters(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(query, currentUser, currentSchoolId);
    return {
      ...normalized,
      gradeLevelId: query.gradeLevelId,
      classId: query.classId,
      studentId: query.studentId,
    };
  }
  async normalizeClassFilters(classId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(query, currentUser, currentSchoolId);
    await this.assertClassReportAccess(classId, normalized.schoolId, currentUser);
    return {
      ...normalized,
      classId,
    };
  }
  async normalizeClassStudentsFilters(classId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassFilters(
      classId,
      query,
      currentUser,
      currentSchoolId,
    );
    return {
      ...normalized,
      attendanceStatus: query.attendanceStatus,
      page: query.page || 1,
      limit: query.limit || 20,
      sortBy: query.sortBy || dto_1.ClassAttendanceStudentSortBy.AttendanceRate,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Asc,
    };
  }
  async normalizeStudentFilters(studentId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(query, currentUser, currentSchoolId);
    await this.assertStudentReportAccess(studentId, normalized.schoolId, currentUser);
    return {
      ...normalized,
      classId: query.classId,
      studentId,
    };
  }
  async normalizeStudentHistoryFilters(studentId, query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeStudentFilters(
      studentId,
      query,
      currentUser,
      currentSchoolId,
    );
    return {
      ...normalized,
      attendanceStatus: query.attendanceStatus,
      page: query.page || 1,
      limit: query.limit || 20,
      sortBy: query.sortBy || dto_1.StudentAttendanceHistorySortBy.RecordDate,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Desc,
    };
  }
  async normalizeRiskFilters(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(query, currentUser, currentSchoolId);
    const teacherScopedStudentIds = await this.getTeacherScopedStudentIds(
      normalized.schoolId,
      currentUser,
      query.classId,
    );
    return {
      ...normalized,
      gradeLevelId: query.gradeLevelId,
      classId: query.classId,
      page: query.page || 1,
      limit: query.limit || 20,
      sortBy: query.sortBy || dto_1.AttendanceRiskListSortBy.AbsentCount,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Desc,
      absentThreshold: query.absentThreshold || 3,
      lateThreshold: query.lateThreshold || 3,
      consecutiveAbsenceThreshold: query.consecutiveAbsenceThreshold || 2,
      teacherScopedStudentIds,
    };
  }
  async normalizeDailyMovementFilters(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(query, currentUser, currentSchoolId);
    const teacherScopedStudentIds = await this.getTeacherScopedStudentIds(
      normalized.schoolId,
      currentUser,
      query.classId,
    );
    return {
      ...normalized,
      gradeLevelId: query.gradeLevelId,
      classId: query.classId,
      studentId: query.studentId,
      locationType: query.locationType,
      exceptionType: query.exceptionType,
      movementStatus: query.movementStatus,
      page: query.page || 1,
      limit: query.limit || 20,
      sortBy: query.sortBy || dto_1.DailyMovementExceptionSortBy.EventDate,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Desc,
      teacherScopedStudentIds,
    };
  }
  async normalizeBaseFilters(query, currentUser, currentSchoolId) {
    const schoolId = this.resolveSchoolScope(currentSchoolId, query.schoolId, currentUser);
    let dateFrom = this.startOfDay(new Date(query.dateFrom));
    let dateTo = this.endOfDay(new Date(query.dateTo));
    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new common_1.BadRequestException('dateFrom and dateTo are required');
    }
    if (dateFrom > dateTo) {
      throw new common_1.BadRequestException('dateFrom must be before or equal to dateTo');
    }
    if (query.academicYearId) {
      const year = await this.prisma.academicYears.findFirst({
        where: { id: query.academicYearId, schoolId },
        select: { startDate: true, endDate: true },
      });
      if (!year) {
        throw new common_1.NotFoundException('Academic year not found');
      }
      dateFrom = new Date(Math.max(dateFrom.getTime(), this.startOfDay(year.startDate).getTime()));
      dateTo = new Date(Math.min(dateTo.getTime(), this.endOfDay(year.endDate).getTime()));
    }
    if (query.termId) {
      const term = await this.prisma.academicTerms.findFirst({
        where: { id: query.termId, schoolId, isDeleted: false },
        select: { startDate: true, endDate: true, academicYearId: true },
      });
      if (!term) {
        throw new common_1.NotFoundException('Academic term not found');
      }
      if (query.academicYearId && term.academicYearId !== query.academicYearId) {
        throw new common_1.BadRequestException('termId does not belong to academicYearId');
      }
      dateFrom = new Date(Math.max(dateFrom.getTime(), this.startOfDay(term.startDate).getTime()));
      dateTo = new Date(Math.min(dateTo.getTime(), this.endOfDay(term.endDate).getTime()));
    }
    if (dateFrom > dateTo) {
      throw new common_1.BadRequestException(
        'Selected date range does not overlap with academic filters',
      );
    }
    const rangeDays =
      Math.ceil(
        (this.startOfDay(dateTo).getTime() - this.startOfDay(dateFrom).getTime()) / 86_400_000,
      ) + 1;
    if (rangeDays > AttendanceReportsService_1.MAX_RANGE_DAYS) {
      throw new common_1.BadRequestException(
        `Maximum report date range is ${AttendanceReportsService_1.MAX_RANGE_DAYS} days`,
      );
    }
    const inferredContextType =
      query.contextType || query.subjectId || query.teacherId || query.timetableId
        ? client_1.AttendanceContextType.CLASS_SESSION
        : undefined;
    return {
      schoolId,
      dateFrom,
      dateTo,
      academicYearId: query.academicYearId,
      termId: query.termId,
      subjectId: query.subjectId,
      teacherId: query.teacherId,
      timetableId: query.timetableId,
      contextType: inferredContextType,
      timeGrain: query.timeGrain || dto_1.AttendanceOverviewTimeGrain.Day,
      threshold: query.threshold || 90,
    };
  }
  resolveSchoolScope(currentSchoolId, requestedSchoolId, currentUser) {
    if (currentSchoolId && requestedSchoolId && currentSchoolId !== requestedSchoolId) {
      throw new common_1.ForbiddenException('Cross-tenant schoolId override is not allowed');
    }
    const effectiveSchoolId = currentSchoolId || requestedSchoolId || currentUser?.schoolId;
    if (!effectiveSchoolId) {
      throw new common_1.BadRequestException('schoolId is required');
    }
    return effectiveSchoolId;
  }
  async assertClassReportAccess(classId, schoolId, currentUser) {
    const roles = Array.isArray(currentUser?.roles)
      ? currentUser.roles
      : currentUser?.role
        ? [currentUser.role]
        : [];
    if (!roles.includes('Teacher')) {
      return;
    }
    const teacherId = currentUser?.id || currentUser?.sub;
    if (!teacherId) {
      throw new common_1.ForbiddenException('Teacher context is invalid');
    }
    const [classSubjectAssignment, timetableAssignment] = await Promise.all([
      this.prisma.classSubjects.findFirst({
        where: {
          classId,
          schoolId,
          teacherId,
        },
        select: { id: true },
      }),
      this.prisma.timetables.findFirst({
        where: {
          classId,
          schoolId,
          teacherId,
        },
        select: { id: true },
      }),
    ]);
    if (!classSubjectAssignment && !timetableAssignment) {
      throw new common_1.ForbiddenException('Teacher does not have access to this class report');
    }
  }
  async assertStudentReportAccess(studentId, schoolId, currentUser) {
    const roles = Array.isArray(currentUser?.roles)
      ? currentUser.roles
      : currentUser?.role
        ? [currentUser.role]
        : [];
    if (roles.includes('Superadmin') || roles.includes('ITSupport') || roles.includes('Admin')) {
      return;
    }
    const userId = currentUser?.id || currentUser?.sub;
    if (!userId) {
      throw new common_1.ForbiddenException('User context is invalid');
    }
    if (roles.includes('Teacher')) {
      const student = await this.prisma.students.findFirst({
        where: {
          id: studentId,
          schoolId,
          isDeleted: false,
        },
        select: { classId: true },
      });
      if (!student) {
        throw new common_1.NotFoundException('Student not found');
      }
      if (!student.classId) {
        throw new common_1.ForbiddenException(
          'Teacher does not have access to this student report',
        );
      }
      await this.assertClassReportAccess(student.classId, schoolId, currentUser);
      return;
    }
    if (roles.includes('Parent')) {
      const link = await this.prisma.parentStudents.findFirst({
        where: {
          parentId: userId,
          studentId,
          OR: [{ schoolId }, { schoolId: null }],
        },
        select: { id: true },
      });
      if (!link) {
        throw new common_1.ForbiddenException('Parents can only access their linked children');
      }
      return;
    }
    if (roles.includes('Student')) {
      const student = await this.prisma.students.findFirst({
        where: {
          id: studentId,
          schoolId,
          isDeleted: false,
        },
        select: { userId: true },
      });
      if (!student) {
        throw new common_1.NotFoundException('Student not found');
      }
      if (student.userId !== userId) {
        throw new common_1.ForbiddenException(
          'Students can only access their own attendance report',
        );
      }
      return;
    }
    throw new common_1.ForbiddenException('You do not have access to this student report');
  }
  async getTeacherScopedStudentIds(schoolId, currentUser, classId) {
    const roles = Array.isArray(currentUser?.roles)
      ? currentUser.roles
      : currentUser?.role
        ? [currentUser.role]
        : [];
    if (!roles.includes('Teacher')) {
      return undefined;
    }
    const teacherId = currentUser?.id || currentUser?.sub;
    if (!teacherId) {
      throw new common_1.ForbiddenException('Teacher context is invalid');
    }
    const [classSubjectAssignments, timetableAssignments] = await Promise.all([
      this.prisma.classSubjects.findMany({
        where: {
          schoolId,
          teacherId,
        },
        select: {
          classId: true,
        },
      }),
      this.prisma.timetables.findMany({
        where: {
          schoolId,
          teacherId,
        },
        select: {
          classId: true,
        },
      }),
    ]);
    const accessibleClassIds = new Set(
      [...classSubjectAssignments, ...timetableAssignments]
        .map((item) => item.classId)
        .filter((value) => Boolean(value)),
    );
    if (classId && !accessibleClassIds.has(classId)) {
      throw new common_1.ForbiddenException(
        'Teacher does not have access to the requested risk list scope',
      );
    }
    if (accessibleClassIds.size === 0) {
      return new Set();
    }
    const students = await this.prisma.students.findMany({
      where: {
        schoolId,
        isDeleted: false,
        classId: {
          in: [...accessibleClassIds],
        },
      },
      select: {
        id: true,
      },
    });
    return new Set(students.map((student) => student.id));
  }
  async getSchool(schoolId) {
    const school = await this.prisma.schools.findUnique({
      where: { id: schoolId },
      select: { id: true, name: true, nameAr: true },
    });
    if (!school) {
      throw new common_1.NotFoundException('School not found');
    }
    return school;
  }
  async getClassScope(classId, schoolId) {
    const classScope = await this.prisma.classes.findFirst({
      where: {
        id: classId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        name: true,
        gradeLevels: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });
    if (!classScope) {
      throw new common_1.NotFoundException('Class not found');
    }
    return classScope;
  }
  async getClassStudentsScope(classId, schoolId, academicYearId) {
    return this.prisma.students.findMany({
      where: {
        schoolId,
        isDeleted: false,
        ...(academicYearId
          ? {
              studentAcademicYears: {
                some: { schoolId, academicYearId, classId, status: { in: ['Active', 'Inactive', 'Suspended'] } },
              },
            }
          : { classId }),
      },
      select: {
        id: true,
        studentCode: true,
        users: {
          select: {
            fullName: true,
            nameAr: true,
          },
        },
      },
      orderBy: {
        users: {
          fullName: 'asc',
        },
      },
    });
  }
  async getStudentScope(studentId, schoolId, academicYearId) {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        studentCode: true,
        userId: true,
        classId: true,
        gradeLevelId: true,
        classes: {
          select: {
            id: true,
            name: true,
          },
        },
        gradeLevels: {
          select: {
            id: true,
            name: true,
          },
        },
        users: {
          select: {
            fullName: true,
            nameAr: true,
          },
        },
        ...(academicYearId
          ? {
              studentAcademicYears: {
                where: { schoolId, academicYearId },
                orderBy: [{ enrolledAt: 'desc' }, { id: 'asc' }],
                take: 1,
                select: {
                  classId: true,
                  gradeLevelId: true,
                  classes: { select: { id: true, name: true } },
                  gradeLevels: { select: { id: true, name: true } },
                },
              },
            }
          : {}),
      },
    });
    if (!student) {
      throw new common_1.NotFoundException('Student not found');
    }
    const placement = student.studentAcademicYears?.[0];
    return {
      id: student.id,
      studentCode: student.studentCode,
      userId: student.userId,
      classId: placement?.classes?.id ?? placement?.classId ?? student.classes?.id ?? student.classId ?? null,
      className: placement?.classes?.name ?? student.classes?.name ?? null,
      gradeLevelId: placement?.gradeLevels?.id ?? placement?.gradeLevelId ?? student.gradeLevels?.id ?? student.gradeLevelId ?? null,
      gradeLevelName: placement?.gradeLevels?.name ?? student.gradeLevels?.name ?? null,
      studentName: student.users?.fullName?.trim() || student.users?.nameAr?.trim() || student.id,
    };
  }
  async getAttendanceRecords(filters) {
    const where = this.buildAttendanceWhere(filters);
    const records = await this.prisma.attendance.findMany({
      where,
      select: {
        id: true,
        contextType: true,
        academicYearId: true,
        gradeLevelId: true,
        classId: true,
        attendanceDate: true,
        timestamp: true,
        status: true,
        studentId: true,
        students: {
          select: {
            id: true,
            studentCode: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        classes: { select: { id: true, name: true, nameAr: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true, stage: true } },
        timetables: {
          select: {
            id: true,
            subjects: {
              select: {
                name: true,
                nameAr: true,
              },
            },
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
      },
      orderBy: [{ attendanceDate: 'asc' }, { timestamp: 'asc' }],
    });
    return records.map((record) => this.attachSnapshotPlacement(record));
  }
  async getDailyMovementRecords(filters) {
    if (filters.teacherScopedStudentIds && filters.teacherScopedStudentIds.size === 0) {
      return [];
    }
    const scopedStudentIds = filters.teacherScopedStudentIds
      ? [...filters.teacherScopedStudentIds]
      : undefined;
    const records = await this.prisma.attendance.findMany({
      where: {
        schoolId: filters.schoolId,
        isDeleted: false,
        contextType: client_1.AttendanceContextType.DAILY_MOVEMENT,
        eventType: {
          in: [client_1.AttendanceEventType.CheckIn, client_1.AttendanceEventType.CheckOut],
        },
        timestamp: {
          gte: this.startOfDay(filters.dateFrom),
          lte: this.endOfDay(filters.dateTo),
        },
        ...(filters.locationType ? { locationType: filters.locationType } : {}),
        ...(filters.movementStatus
          ? {
              OR: [
                {
                  eventType: client_1.AttendanceEventType.CheckIn,
                  status: filters.movementStatus,
                },
                {
                  eventType: client_1.AttendanceEventType.CheckOut,
                },
              ],
            }
          : {}),
        ...(scopedStudentIds
          ? {
              studentId: {
                in: scopedStudentIds,
              },
            }
          : {}),
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        students: {
          schoolId: filters.schoolId,
          isDeleted: false,
          ...(filters.studentId ? { id: filters.studentId } : {}),
        },
      },
      select: {
        id: true,
        sessionId: true,
        contextType: true,
        attendanceDate: true,
        timestamp: true,
        status: true,
        eventType: true,
        locationType: true,
        locationName: true,
        method: true,
        studentId: true,
        academicYearId: true,
        gradeLevelId: true,
        classId: true,
        students: {
          select: {
            id: true,
            studentCode: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        classes: { select: { id: true, name: true, nameAr: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true, stage: true } },
      },
      orderBy: [{ timestamp: 'asc' }, { id: 'asc' }],
    });
    return records.map((record) => this.attachSnapshotPlacement(record));
  }

  attachSnapshotPlacement(record: any) {
    return {
      ...record,
      // Legacy records intentionally expose no fabricated placement. The
      // mutable Students projection is not a historical source of truth.
      students: record.students
        ? {
            ...record.students,
            classId: record.classId ?? null,
            gradeLevelId: record.gradeLevelId ?? null,
            classes: record.classes ?? null,
            gradeLevels: record.gradeLevels ?? null,
          }
        : null,
    };
  }
  buildAttendanceWhere(filters) {
    const explicitStatus = filters.attendanceStatus;
    const currentStudentWhere = {
      schoolId: filters.schoolId,
      isDeleted: false,
      ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
      ...(filters.classId ? { classId: filters.classId } : {}),
      ...(filters.studentId ? { id: filters.studentId } : {}),
    };
    const historicalStudentWhere = {
      schoolId: filters.schoolId,
      isDeleted: false,
      ...(filters.studentId ? { id: filters.studentId } : {}),
    };
    const timetableWhere: Record<string, any> = {
      ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
      ...(filters.termId ? { termId: filters.termId } : {}),
      ...(filters.classId ? { classId: filters.classId } : {}),
      ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
      ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
      ...(filters.timetableId ? { id: filters.timetableId } : {}),
    };
    if (filters.gradeLevelId) {
      timetableWhere.classes = { gradeLevelId: filters.gradeLevelId };
    }
    const hasTimetableFilters = Object.keys(timetableWhere).length > 0;
    const baseWhere = {
      schoolId: filters.schoolId,
      isDeleted: false,
      eventType: client_1.AttendanceEventType.CheckIn,
      status: explicitStatus
        ? explicitStatus
        : { in: AttendanceReportsService_1.INCLUDED_STATUSES },
      students: historicalStudentWhere,
    };
    if (filters.contextType === client_1.AttendanceContextType.CLASS_SESSION) {
      return {
        ...baseWhere,
        contextType: client_1.AttendanceContextType.CLASS_SESSION,
        attendanceDate: {
          gte: this.startOfDay(filters.dateFrom),
          lte: this.startOfDay(filters.dateTo),
        },
        ...(hasTimetableFilters ? { timetables: timetableWhere } : {}),
      };
    }
    if (filters.contextType === client_1.AttendanceContextType.DAILY_MOVEMENT) {
      return {
        ...baseWhere,
        students: historicalStudentWhere,
        contextType: client_1.AttendanceContextType.DAILY_MOVEMENT,
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        timestamp: {
          gte: this.startOfDay(filters.dateFrom),
          lte: this.endOfDay(filters.dateTo),
        },
      };
    }
    if (hasTimetableFilters) {
      return {
        ...baseWhere,
        contextType: client_1.AttendanceContextType.CLASS_SESSION,
        attendanceDate: {
          gte: this.startOfDay(filters.dateFrom),
          lte: this.startOfDay(filters.dateTo),
        },
        timetables: timetableWhere,
      };
    }
    return {
      ...baseWhere,
      OR: [
        {
          contextType: client_1.AttendanceContextType.CLASS_SESSION,
          attendanceDate: {
            gte: this.startOfDay(filters.dateFrom),
            lte: this.startOfDay(filters.dateTo),
          },
        },
        {
          contextType: client_1.AttendanceContextType.DAILY_MOVEMENT,
          timestamp: {
            gte: this.startOfDay(filters.dateFrom),
            lte: this.endOfDay(filters.dateTo),
          },
        },
      ],
    };
  }
  async buildOverviewSummary(filters, schoolName, records) {
    const studentWhere = {
      schoolId: filters.schoolId,
      isDeleted: false,
      ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
      ...(filters.classId ? { classId: filters.classId } : {}),
      ...(filters.studentId ? { id: filters.studentId } : {}),
    };
    const classWhere = {
      schoolId: filters.schoolId,
      isDeleted: false,
      ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
      ...(filters.classId ? { id: filters.classId } : {}),
    };
    const [totalStudents, totalClasses] = await Promise.all([
      this.prisma.students.count({ where: studentWhere }),
      this.prisma.classes.count({ where: classWhere }),
    ]);
    const overall = this.calculateMetrics(records);
    const dailyMovement = this.calculateMetrics(
      records.filter(
        (record) => record.contextType === client_1.AttendanceContextType.DAILY_MOVEMENT,
      ),
    );
    const classSession = this.calculateMetrics(
      records.filter(
        (record) => record.contextType === client_1.AttendanceContextType.CLASS_SESSION,
      ),
    );
    return {
      schoolId: filters.schoolId,
      schoolName,
      totalStudents,
      totalClasses,
      totalRecords: overall.totalRecords,
      overallAttendanceRate: this.toAttendanceRate(overall),
      presentCount: overall.presentCount,
      absentCount: overall.absentCount,
      lateCount: overall.lateCount,
      excusedCount: overall.excusedCount,
      selectedContextType: filters.contextType ?? null,
      dailyMovementRate: this.toAttendanceRate(dailyMovement),
      classSessionRate: this.toAttendanceRate(classSession),
    };
  }
  buildClassSummary(classScope, filters, records, studentRows) {
    const overall = this.calculateMetrics(records);
    return {
      classId: classScope.id,
      className: classScope.name,
      gradeLevelName: classScope.gradeLevels?.name ?? null,
      totalStudents: studentRows.length,
      totalRecords: overall.totalRecords,
      overallAttendanceRate: this.toAttendanceRate(overall),
      presentCount: overall.presentCount,
      absentCount: overall.absentCount,
      lateCount: overall.lateCount,
      excusedCount: overall.excusedCount,
      underThresholdStudents: studentRows.filter((row) => row.isUnderThreshold).length,
      selectedContextType: filters.contextType ?? null,
    };
  }
  buildStudentSummary(studentScope, filters, records) {
    const metrics = this.calculateMetrics(records);
    const attendanceRate = this.toAttendanceRate(metrics);
    const sortedDates = records
      .map((record) => this.getRecordDate(record))
      .sort((left, right) => right.getTime() - left.getTime());
    return {
      studentId: studentScope.id,
      studentCode: studentScope.studentCode,
      studentName: studentScope.studentName,
      classId: studentScope.classId,
      className: studentScope.className,
      gradeLevelId: studentScope.gradeLevelId,
      gradeLevelName: studentScope.gradeLevelName,
      totalRecords: metrics.totalRecords,
      overallAttendanceRate: attendanceRate,
      presentCount: metrics.presentCount,
      absentCount: metrics.absentCount,
      lateCount: metrics.lateCount,
      excusedCount: metrics.excusedCount,
      lastAttendanceDate: sortedDates.length ? this.toDateString(sortedDates[0]) : null,
      isUnderThreshold: attendanceRate < filters.threshold,
      selectedContextType: filters.contextType ?? null,
    };
  }
  buildTrend(records, timeGrain) {
    const buckets = new Map();
    for (const record of records) {
      const recordDate = this.getRecordDate(record);
      const bucket = this.getBucket(recordDate, timeGrain);
      const existing = buckets.get(bucket.key);
      if (existing) {
        existing.records.push(record);
      } else {
        buckets.set(bucket.key, { label: bucket.label, records: [record] });
      }
    }
    return [...buckets.entries()]
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([bucketKey, value]) => {
        const metrics = this.calculateMetrics(value.records);
        return {
          bucketKey,
          label: value.label,
          totalRecords: metrics.totalRecords,
          attendanceRate: this.toAttendanceRate(metrics),
          presentCount: metrics.presentCount,
          absentCount: metrics.absentCount,
          lateCount: metrics.lateCount,
          excusedCount: metrics.excusedCount,
        };
      });
  }
  buildBreakdown(records) {
    return {
      byContextType: this.buildContextBreakdown(records),
      byGradeLevel: this.buildGradeBreakdown(records),
      byClass: this.buildClassBreakdown(records),
    };
  }
  buildContextBreakdown(records) {
    const grouped = new Map();
    for (const record of records) {
      const bucket = grouped.get(record.contextType) || [];
      bucket.push(record);
      grouped.set(record.contextType, bucket);
    }
    return [...grouped.entries()].map(([contextType, items]) => {
      const metrics = this.calculateMetrics(items);
      return {
        contextType,
        totalRecords: metrics.totalRecords,
        attendanceRate: this.toAttendanceRate(metrics),
        presentCount: metrics.presentCount,
        absentCount: metrics.absentCount,
        lateCount: metrics.lateCount,
        excusedCount: metrics.excusedCount,
      };
    });
  }
  buildGradeBreakdown(records) {
    const grouped = new Map();
    for (const record of records) {
      const grade = record.students?.gradeLevels;
      if (!grade) {
        continue;
      }
      const existing = grouped.get(grade.id) || {
        name: grade.name,
        stage: grade.stage ?? null,
        records: [],
        studentIds: new Set(),
      };
      existing.records.push(record);
      existing.studentIds.add(record.studentId);
      grouped.set(grade.id, existing);
    }
    return [...grouped.entries()]
      .map(([gradeLevelId, value]) => {
        const metrics = this.calculateMetrics(value.records);
        return {
          gradeLevelId,
          gradeLevelName: value.name,
          stage: value.stage,
          totalStudents: value.studentIds.size,
          totalRecords: metrics.totalRecords,
          attendanceRate: this.toAttendanceRate(metrics),
          absentCount: metrics.absentCount,
          lateCount: metrics.lateCount,
        };
      })
      .sort((left, right) => right.attendanceRate - left.attendanceRate);
  }
  buildClassBreakdown(records) {
    const grouped = new Map();
    for (const record of records) {
      const cls = record.students?.classes;
      if (!cls) {
        continue;
      }
      const existing = grouped.get(cls.id) || {
        className: cls.name,
        gradeLevelName: record.students?.gradeLevels?.name ?? null,
        records: [],
        studentIds: new Set(),
      };
      existing.records.push(record);
      existing.studentIds.add(record.studentId);
      grouped.set(cls.id, existing);
    }
    return [...grouped.entries()]
      .map(([classId, value]) => {
        const metrics = this.calculateMetrics(value.records);
        return {
          classId,
          className: value.className,
          gradeLevelName: value.gradeLevelName ?? null,
          totalStudents: value.studentIds.size,
          totalRecords: metrics.totalRecords,
          attendanceRate: this.toAttendanceRate(metrics),
          absentCount: metrics.absentCount,
          lateCount: metrics.lateCount,
        };
      })
      .sort((left, right) => right.attendanceRate - left.attendanceRate);
  }
  buildClassStudentRows(students, records, threshold) {
    const grouped = new Map();
    for (const record of records) {
      const bucket = grouped.get(record.studentId) || [];
      bucket.push(record);
      grouped.set(record.studentId, bucket);
    }
    return students.map((student) => {
      const studentRecords = grouped.get(student.id) || [];
      const metrics = this.calculateMetrics(studentRecords);
      const attendanceRate = this.toAttendanceRate(metrics);
      const lastAttendanceDate = studentRecords.length
        ? this.toDateString(
            studentRecords
              .map((record) => this.getRecordDate(record))
              .sort((left, right) => right.getTime() - left.getTime())[0],
          )
        : null;
      const studentName =
        student.users?.fullName?.trim() || student.users?.nameAr?.trim() || student.id;
      return {
        studentId: student.id,
        studentCode: student.studentCode,
        studentName,
        totalRecords: metrics.totalRecords,
        attendanceRate,
        presentCount: metrics.presentCount,
        absentCount: metrics.absentCount,
        lateCount: metrics.lateCount,
        excusedCount: metrics.excusedCount,
        lastAttendanceDate,
        isUnderThreshold: attendanceRate < threshold,
      };
    });
  }
  buildStudentHistoryRows(records) {
    return records.map((record) => ({
      attendanceId: record.id,
      recordDate: this.toDateString(this.getRecordDate(record)),
      contextType: record.contextType,
      status: record.status,
      className: record.students?.classes?.name ?? null,
      subjectName: record.timetables?.subjects?.name ?? null,
      teacherName: record.timetables?.users?.fullName ?? record.timetables?.users?.nameAr ?? null,
      timetableId: record.timetables?.id ?? null,
    }));
  }
  sortClassStudentRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Desc ? -1 : 1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case dto_1.ClassAttendanceStudentSortBy.StudentName:
          return left.studentName.localeCompare(right.studentName) * direction;
        case dto_1.ClassAttendanceStudentSortBy.AbsentCount:
          return (left.absentCount - right.absentCount) * direction;
        case dto_1.ClassAttendanceStudentSortBy.LateCount:
          return (left.lateCount - right.lateCount) * direction;
        case dto_1.ClassAttendanceStudentSortBy.TotalRecords:
          return (left.totalRecords - right.totalRecords) * direction;
        case dto_1.ClassAttendanceStudentSortBy.LastAttendanceDate:
          return (
            (((left.lastAttendanceDate && new Date(left.lastAttendanceDate).getTime()) || 0) -
              ((right.lastAttendanceDate && new Date(right.lastAttendanceDate).getTime()) || 0)) *
            direction
          );
        case dto_1.ClassAttendanceStudentSortBy.AttendanceRate:
        default:
          return (left.attendanceRate - right.attendanceRate) * direction;
      }
    });
  }
  sortStudentHistoryRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Desc ? -1 : 1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case dto_1.StudentAttendanceHistorySortBy.Status:
          return (left.status || '').localeCompare(right.status || '') * direction;
        case dto_1.StudentAttendanceHistorySortBy.ContextType:
          return left.contextType.localeCompare(right.contextType) * direction;
        case dto_1.StudentAttendanceHistorySortBy.RecordDate:
        default:
          return (
            (new Date(left.recordDate).getTime() - new Date(right.recordDate).getTime()) * direction
          );
      }
    });
  }
  calculateMetrics(records) {
    const metrics = {
      totalRecords: records.length,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
      excusedCount: 0,
    };
    for (const record of records) {
      switch (record.status) {
        case client_1.AttendanceStatus.Present:
          metrics.presentCount += 1;
          break;
        case client_1.AttendanceStatus.Absent:
          metrics.absentCount += 1;
          break;
        case client_1.AttendanceStatus.Late:
          metrics.lateCount += 1;
          break;
        case client_1.AttendanceStatus.Excused:
          metrics.excusedCount += 1;
          break;
        default:
          break;
      }
    }
    return metrics;
  }
  toAttendanceRate(metrics) {
    if (metrics.totalRecords === 0) {
      return 0;
    }
    return this.round(((metrics.presentCount + metrics.lateCount) / metrics.totalRecords) * 100);
  }
  buildOverviewAlerts(summary, threshold) {
    const alerts = [];
    if (summary.totalRecords === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No attendance records were found for the selected filters.',
      });
      return alerts;
    }
    if (summary.overallAttendanceRate < threshold) {
      alerts.push({
        level:
          summary.overallAttendanceRate < Math.max(60, threshold - 15) ? 'critical' : 'warning',
        code: 'ATTENDANCE_BELOW_THRESHOLD',
        message: `Overall attendance rate is below the selected threshold of ${threshold}%.`,
      });
    }
    if (summary.absentCount > summary.presentCount) {
      alerts.push({
        level: 'critical',
        code: 'ABSENCES_EXCEED_PRESENT',
        message: 'Absence volume is higher than present records for the selected range.',
      });
    }
    return alerts;
  }
  buildClassAlerts(summary, threshold) {
    const alerts = [];
    if (summary.totalRecords === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No attendance records were found for the selected class and filters.',
      });
      return alerts;
    }
    if (summary.overallAttendanceRate < threshold) {
      alerts.push({
        level:
          summary.overallAttendanceRate < Math.max(60, threshold - 15) ? 'critical' : 'warning',
        code: 'ATTENDANCE_BELOW_THRESHOLD',
        message: `Class attendance rate is below the selected threshold of ${threshold}%.`,
      });
    }
    if (summary.underThresholdStudents > 0) {
      alerts.push({
        level:
          summary.underThresholdStudents >= Math.max(3, Math.ceil(summary.totalStudents * 0.25))
            ? 'warning'
            : 'info',
        code: 'UNDER_THRESHOLD_STUDENTS',
        message:
          'Some students in this class are currently below the selected attendance threshold.',
      });
    }
    if (summary.absentCount > summary.presentCount) {
      alerts.push({
        level: 'critical',
        code: 'ABSENCES_EXCEED_PRESENT',
        message: 'Absence volume is higher than present records for the selected class and range.',
      });
    }
    return alerts;
  }
  buildStudentAlerts(summary, threshold) {
    const alerts = [];
    if (summary.totalRecords === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No attendance records were found for the selected student and filters.',
      });
      return alerts;
    }
    if (summary.overallAttendanceRate < threshold) {
      alerts.push({
        level:
          summary.overallAttendanceRate < Math.max(60, threshold - 15) ? 'critical' : 'warning',
        code: 'ATTENDANCE_BELOW_THRESHOLD',
        message: `Student attendance rate is below the selected threshold of ${threshold}%.`,
      });
    }
    if (summary.absentCount > summary.presentCount) {
      alerts.push({
        level: 'critical',
        code: 'ABSENCES_EXCEED_PRESENT',
        message:
          'Absence volume is higher than present records for the selected student and range.',
      });
    }
    if (summary.lateCount > 0) {
      alerts.push({
        level: summary.lateCount >= 3 ? 'warning' : 'info',
        code: 'LATE_RECORDS_PRESENT',
        message: 'The selected student has late attendance records in the current range.',
      });
    }
    return alerts;
  }
  buildRiskSummary(listKey, filters, totalMatched) {
    return {
      listKey,
      totalMatched,
      threshold: filters.threshold,
      absentThreshold: filters.absentThreshold,
      lateThreshold: filters.lateThreshold,
      consecutiveAbsenceThreshold: filters.consecutiveAbsenceThreshold,
    };
  }
  buildRiskAlerts(listKey, totalMatched) {
    if (totalMatched > 0) {
      return [];
    }
    return [
      {
        level: 'info',
        code: 'NO_DATA',
        message: `No ${listKey} rows were found for the selected filters.`,
      },
    ];
  }
  buildRiskMetadata(listKey, filters) {
    return {
      reportKey: `${AttendanceReportsService_1.RISK_REPORT_KEY_PREFIX}.${listKey}`,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        gradeLevelId: filters.gradeLevelId,
        classId: filters.classId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        timetableId: filters.timetableId,
        contextType: filters.contextType,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
        absentThreshold: filters.absentThreshold,
        lateThreshold: filters.lateThreshold,
        consecutiveAbsenceThreshold: filters.consecutiveAbsenceThreshold,
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      },
    };
  }
  buildDailyMovementMetadata(filters) {
    return {
      reportKey: AttendanceReportsService_1.DAILY_MOVEMENT_REPORT_KEY,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: dto_1.AttendanceOverviewTimeGrain.Day,
      filtersApplied: {
        schoolId: filters.schoolId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        gradeLevelId: filters.gradeLevelId,
        classId: filters.classId,
        studentId: filters.studentId,
        locationType: filters.locationType,
        exceptionType: filters.exceptionType,
        movementStatus: filters.movementStatus,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      },
    };
  }
  buildOverviewMetadata(filters) {
    return {
      reportKey: AttendanceReportsService_1.OVERVIEW_REPORT_KEY,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        gradeLevelId: filters.gradeLevelId,
        classId: filters.classId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        studentId: filters.studentId,
        timetableId: filters.timetableId,
        contextType: filters.contextType,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
      },
    };
  }
  buildClassMetadata(filters) {
    const studentFilters = filters;
    return {
      reportKey: AttendanceReportsService_1.CLASS_REPORT_KEY,
      generatedAt: new Date(),
      scope: 'class',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        classId: filters.classId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        timetableId: filters.timetableId,
        contextType: filters.contextType,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
        attendanceStatus: studentFilters.attendanceStatus,
        page: studentFilters.page,
        limit: studentFilters.limit,
        sortBy: studentFilters.sortBy,
        sortOrder: studentFilters.sortOrder,
      },
    };
  }
  buildStudentMetadata(filters) {
    const historyFilters = filters;
    return {
      reportKey: AttendanceReportsService_1.STUDENT_REPORT_KEY,
      generatedAt: new Date(),
      scope: 'student',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        studentId: filters.studentId,
        classId: filters.classId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        timetableId: filters.timetableId,
        contextType: filters.contextType,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
        attendanceStatus: historyFilters.attendanceStatus,
        page: historyFilters.page,
        limit: historyFilters.limit,
        sortBy: historyFilters.sortBy,
        sortOrder: historyFilters.sortOrder,
      },
    };
  }
  buildRiskRows(records, filters, listKey) {
    const grouped = new Map();
    for (const record of records) {
      const studentRecords = grouped.get(record.studentId);
      if (studentRecords) {
        studentRecords.push(record);
      } else {
        grouped.set(record.studentId, [record]);
      }
    }
    return [...grouped.entries()]
      .map(([studentId, studentRecords]) => this.buildRiskRow(studentId, studentRecords, filters))
      .filter((row) => {
        if (!row) {
          return false;
        }
        switch (listKey) {
          case entities_1.AttendanceRiskListKey.ChronicAbsence:
            return row.absentCount >= filters.absentThreshold;
          case entities_1.AttendanceRiskListKey.FrequentLate:
            return row.lateCount >= filters.lateThreshold;
          case entities_1.AttendanceRiskListKey.LowAttendance:
            return row.attendanceRate < filters.threshold;
          case entities_1.AttendanceRiskListKey.AbsenteeismAlerts:
            return (
              row.absentCount >= filters.absentThreshold &&
              (row.consecutiveAbsenceCount >= filters.consecutiveAbsenceThreshold ||
                row.attendanceRate < filters.threshold ||
                row.absentCount > row.presentCount)
            );
          default:
            return false;
        }
      })
      .map((row) => this.decorateRiskRow(row, filters, listKey));
  }
  buildRiskRow(studentId, records, filters) {
    const first = records[0];
    const student = first?.students;
    if (!student) {
      return null;
    }
    const metrics = this.calculateMetrics(records);
    const attendanceRate = this.toAttendanceRate(metrics);
    const sortedDates = records
      .map((record) => this.getRecordDate(record))
      .sort((left, right) => right.getTime() - left.getTime());
    return {
      studentId,
      studentCode: student.studentCode,
      studentName: student.users?.fullName?.trim() || student.users?.nameAr?.trim() || studentId,
      classId: student.classes?.id ?? student.classId ?? null,
      className: student.classes?.name ?? null,
      gradeLevelId: student.gradeLevels?.id ?? student.gradeLevelId ?? null,
      gradeLevelName: student.gradeLevels?.name ?? null,
      totalRecords: metrics.totalRecords,
      attendanceRate,
      presentCount: metrics.presentCount,
      absentCount: metrics.absentCount,
      lateCount: metrics.lateCount,
      excusedCount: metrics.excusedCount,
      consecutiveAbsenceCount: this.getConsecutiveAbsenceCount(records),
      lastAttendanceDate: sortedDates.length ? this.toDateString(sortedDates[0]) : null,
      reason: this.buildRiskReason(metrics, attendanceRate, filters),
      severity: this.resolveRiskSeverity(metrics, attendanceRate, filters),
    };
  }
  decorateRiskRow(row, filters, listKey) {
    switch (listKey) {
      case entities_1.AttendanceRiskListKey.ChronicAbsence:
        return {
          ...row,
          reason: `Absent ${row.absentCount} times in the selected range.`,
          severity:
            row.absentCount >= filters.absentThreshold + 2 ||
            row.consecutiveAbsenceCount >= filters.consecutiveAbsenceThreshold
              ? 'critical'
              : 'warning',
        };
      case entities_1.AttendanceRiskListKey.FrequentLate:
        return {
          ...row,
          reason: `Late ${row.lateCount} times in the selected range.`,
          severity: row.lateCount >= filters.lateThreshold + 2 ? 'critical' : 'warning',
        };
      case entities_1.AttendanceRiskListKey.LowAttendance:
        return {
          ...row,
          reason: `Attendance rate is ${this.round(row.attendanceRate)}%, below the threshold of ${filters.threshold}%.`,
          severity:
            row.attendanceRate < Math.max(60, filters.threshold - 15) ? 'critical' : 'warning',
        };
      case entities_1.AttendanceRiskListKey.AbsenteeismAlerts:
        return {
          ...row,
          reason:
            row.consecutiveAbsenceCount >= filters.consecutiveAbsenceThreshold
              ? `Consecutive absences reached ${row.consecutiveAbsenceCount} days.`
              : `Absenteeism indicators exceeded the selected risk thresholds.`,
          severity:
            row.consecutiveAbsenceCount >= filters.consecutiveAbsenceThreshold + 1 ||
            row.absentCount > row.presentCount
              ? 'critical'
              : 'warning',
        };
      default:
        return row;
    }
  }
  sortRiskRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      let comparison = 0;
      switch (sortBy) {
        case dto_1.AttendanceRiskListSortBy.StudentName:
          comparison = left.studentName.localeCompare(right.studentName);
          break;
        case dto_1.AttendanceRiskListSortBy.AttendanceRate:
          comparison = left.attendanceRate - right.attendanceRate;
          break;
        case dto_1.AttendanceRiskListSortBy.LateCount:
          comparison = left.lateCount - right.lateCount;
          break;
        case dto_1.AttendanceRiskListSortBy.ConsecutiveAbsenceCount:
          comparison = left.consecutiveAbsenceCount - right.consecutiveAbsenceCount;
          break;
        case dto_1.AttendanceRiskListSortBy.LastAttendanceDate:
          comparison = (left.lastAttendanceDate || '').localeCompare(
            right.lastAttendanceDate || '',
          );
          break;
        case dto_1.AttendanceRiskListSortBy.AbsentCount:
        default:
          comparison = left.absentCount - right.absentCount;
          break;
      }
      if (comparison === 0) {
        comparison = left.studentName.localeCompare(right.studentName);
      }
      return comparison * direction;
    });
  }
  getConsecutiveAbsenceCount(records) {
    const sorted = [...records].sort(
      (left, right) => this.getRecordDate(right).getTime() - this.getRecordDate(left).getTime(),
    );
    let count = 0;
    for (const record of sorted) {
      if (record.status === client_1.AttendanceStatus.Absent) {
        count += 1;
        continue;
      }
      break;
    }
    return count;
  }
  buildRiskReason(metrics, attendanceRate, filters) {
    if (attendanceRate < filters.threshold) {
      return `Attendance rate is ${this.round(attendanceRate)}%.`;
    }
    if (metrics.absentCount >= filters.absentThreshold) {
      return `Absent ${metrics.absentCount} times in the selected range.`;
    }
    if (metrics.lateCount >= filters.lateThreshold) {
      return `Late ${metrics.lateCount} times in the selected range.`;
    }
    return 'Attendance risk indicators exceeded the selected thresholds.';
  }
  resolveRiskSeverity(metrics, attendanceRate, filters) {
    if (
      attendanceRate < Math.max(60, filters.threshold - 15) ||
      metrics.absentCount > metrics.presentCount
    ) {
      return 'critical';
    }
    return 'warning';
  }
  buildDailyMovementSummary(sessions, records) {
    const lateArrivals = sessions.filter((session) =>
      this.getSessionExceptionTypes(session).includes(dto_1.DailyMovementExceptionType.LateArrival),
    ).length;
    const missingCheckouts = sessions.filter((session) =>
      this.getSessionExceptionTypes(session).includes(
        dto_1.DailyMovementExceptionType.MissingCheckout,
      ),
    ).length;
    const incompleteMovements = sessions.filter((session) =>
      this.getSessionExceptionTypes(session).some((type) =>
        [
          dto_1.DailyMovementExceptionType.MissingCheckout,
          dto_1.DailyMovementExceptionType.IncompleteMovement,
          dto_1.DailyMovementExceptionType.CheckoutWithoutCheckin,
          dto_1.DailyMovementExceptionType.DuplicateCheckin,
          dto_1.DailyMovementExceptionType.DuplicateCheckout,
        ].includes(type),
      ),
    ).length;
    const activeExceptions = sessions.filter(
      (session) => this.getSessionExceptionTypes(session).length > 0,
    ).length;
    return {
      totalCheckIns: records.filter(
        (record) => record.eventType === client_1.AttendanceEventType.CheckIn,
      ).length,
      totalCheckOuts: records.filter(
        (record) => record.eventType === client_1.AttendanceEventType.CheckOut,
      ).length,
      uniqueStudents: new Set(records.map((record) => record.studentId)).size,
      lateArrivals,
      missingCheckouts,
      incompleteMovements,
      activeExceptions,
    };
  }
  buildDailyMovementAlerts(summary) {
    const alerts = [];
    if (summary.totalCheckIns === 0 && summary.totalCheckOuts === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No daily movement records were found for the selected filters.',
      });
    }
    if (summary.missingCheckouts > 0) {
      alerts.push({
        level: 'warning',
        code: 'MISSING_CHECKOUTS_PRESENT',
        message: `${summary.missingCheckouts} sessions are missing checkout records.`,
      });
    }
    if (summary.activeExceptions > 0) {
      alerts.push({
        level: summary.activeExceptions >= 10 ? 'critical' : 'warning',
        code: 'DAILY_MOVEMENT_EXCEPTIONS_PRESENT',
        message: `${summary.activeExceptions} active daily movement exceptions need review.`,
      });
    }
    return alerts.length > 0 ? alerts : undefined;
  }
  groupDailyMovementSessions(records) {
    const sessions = new Map();
    for (const record of records) {
      if (!record.students) {
        continue;
      }
      const key = `${record.studentId}:${record.sessionId}`;
      const existing = sessions.get(key);
      const eventDate = record.attendanceDate
        ? this.startOfDay(record.attendanceDate)
        : this.startOfDay(record.timestamp);
      if (!existing) {
        sessions.set(key, {
          sessionId: record.sessionId,
          studentId: record.studentId,
          studentCode: record.students.studentCode,
          studentName: this.getStudentName(record.students),
          classId: record.students.classId,
          className: record.students.classes?.name || null,
          gradeLevelId: record.students.gradeLevelId,
          gradeLevelName: record.students.gradeLevels?.name || null,
          eventDate,
          checkInRecords: record.eventType === client_1.AttendanceEventType.CheckIn ? [record] : [],
          checkOutRecords:
            record.eventType === client_1.AttendanceEventType.CheckOut ? [record] : [],
          checkInTime:
            record.eventType === client_1.AttendanceEventType.CheckIn ? record.timestamp : null,
          checkOutTime:
            record.eventType === client_1.AttendanceEventType.CheckOut ? record.timestamp : null,
          latestEventTime: record.timestamp,
          status: record.status,
          locationType: record.locationType,
          locationName: record.locationName,
          method: record.method,
        });
        continue;
      }
      if (record.eventType === client_1.AttendanceEventType.CheckIn) {
        existing.checkInRecords.push(record);
        if (!existing.checkInTime || record.timestamp < existing.checkInTime) {
          existing.checkInTime = record.timestamp;
        }
        if (record.status === client_1.AttendanceStatus.Late) {
          existing.status = client_1.AttendanceStatus.Late;
        } else if (!existing.status) {
          existing.status = record.status;
        }
      } else {
        existing.checkOutRecords.push(record);
        if (!existing.checkOutTime || record.timestamp > existing.checkOutTime) {
          existing.checkOutTime = record.timestamp;
        }
      }
      if (!existing.latestEventTime || record.timestamp > existing.latestEventTime) {
        existing.latestEventTime = record.timestamp;
      }
      if (!existing.locationType && record.locationType) {
        existing.locationType = record.locationType;
      }
      if (!existing.locationName && record.locationName) {
        existing.locationName = record.locationName;
      }
    }
    return [...sessions.values()];
  }
  buildDailyMovementExceptionRows(sessions, exceptionType) {
    const rows = [];
    for (const session of sessions) {
      const exceptionTypes = this.getSessionExceptionTypes(session);
      if (exceptionTypes.length === 0) {
        continue;
      }
      const selectedType =
        exceptionType && exceptionTypes.includes(exceptionType)
          ? exceptionType
          : exceptionType
            ? undefined
            : exceptionTypes[0];
      if (!selectedType) {
        continue;
      }
      rows.push({
        sessionId: session.sessionId,
        studentId: session.studentId,
        studentCode: session.studentCode,
        studentName: session.studentName,
        classId: session.classId,
        className: session.className,
        gradeLevelId: session.gradeLevelId,
        gradeLevelName: session.gradeLevelName,
        eventDate: this.toDateString(session.eventDate),
        checkInTime: this.toDateTimeString(session.checkInTime),
        checkOutTime: this.toDateTimeString(session.checkOutTime),
        latestEventTime: this.toDateTimeString(session.latestEventTime),
        status: session.status,
        locationType: session.locationType,
        locationName: session.locationName,
        method: session.method,
        exceptionType: selectedType,
        severity: this.resolveDailyMovementSeverity(selectedType),
        reason: this.getDailyMovementReason(selectedType),
      });
    }
    return rows;
  }
  buildDailyMovementLateArrivalsRows(sessions) {
    return sessions
      .filter((session) => session.checkInTime && session.status === client_1.AttendanceStatus.Late)
      .map((session) => ({
        attendanceId: session.checkInRecords[0]?.id || `${session.sessionId}-check-in`,
        sessionId: session.sessionId,
        studentId: session.studentId,
        studentCode: session.studentCode,
        studentName: session.studentName,
        className: session.className || null,
        gradeLevelName: session.gradeLevelName || null,
        checkInTime: session.checkInTime.toISOString(),
        lateByMinutes: Math.max(
          0,
          Math.round(
            (session.checkInTime.getTime() - this.startOfDay(session.checkInTime).getTime()) /
              60_000,
          ),
        ),
        locationType: session.locationType || null,
        locationName: session.locationName || null,
      }));
  }
  buildDailyMovementMissingCheckoutRows(sessions) {
    const now = Date.now();
    return sessions
      .filter(
        (session) =>
          session.checkInTime &&
          session.checkInRecords.length > 0 &&
          session.checkOutRecords.length === 0,
      )
      .map((session) => ({
        attendanceId: session.checkInRecords[0]?.id || `${session.sessionId}-check-in`,
        sessionId: session.sessionId,
        studentId: session.studentId,
        studentCode: session.studentCode,
        studentName: session.studentName,
        className: session.className || null,
        gradeLevelName: session.gradeLevelName || null,
        checkInTime: session.checkInTime.toISOString(),
        minutesOpen: Math.max(0, Math.round((now - session.checkInTime.getTime()) / 60_000)),
        locationType: session.locationType || null,
        locationName: session.locationName || null,
      }));
  }
  sortDailyMovementLateArrivalsRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case dto_1.DailyMovementExceptionSortBy.StudentName:
          return direction * left.studentName.localeCompare(right.studentName);
        case dto_1.DailyMovementExceptionSortBy.LateByMinutes:
          return direction * (left.lateByMinutes - right.lateByMinutes);
        case dto_1.DailyMovementExceptionSortBy.CheckInTime:
        case dto_1.DailyMovementExceptionSortBy.EventDate:
        default:
          return (
            direction *
            (new Date(left.checkInTime).getTime() - new Date(right.checkInTime).getTime())
          );
      }
    });
  }
  sortDailyMovementMissingCheckoutsRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case dto_1.DailyMovementExceptionSortBy.StudentName:
          return direction * left.studentName.localeCompare(right.studentName);
        case dto_1.DailyMovementExceptionSortBy.MinutesOpen:
          return direction * (left.minutesOpen - right.minutesOpen);
        case dto_1.DailyMovementExceptionSortBy.CheckInTime:
        case dto_1.DailyMovementExceptionSortBy.EventDate:
        default:
          return (
            direction *
            (new Date(left.checkInTime).getTime() - new Date(right.checkInTime).getTime())
          );
      }
    });
  }
  sortDailyMovementExceptionRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    const sorted = [...rows];
    sorted.sort((left, right) => {
      const compareText = (a, b) => (a || '').localeCompare(b || '');
      switch (sortBy) {
        case dto_1.DailyMovementExceptionSortBy.StudentName:
          return direction * compareText(left.studentName, right.studentName);
        case dto_1.DailyMovementExceptionSortBy.CheckInTime:
          return direction * compareText(left.checkInTime, right.checkInTime);
        case dto_1.DailyMovementExceptionSortBy.CheckOutTime:
          return direction * compareText(left.checkOutTime, right.checkOutTime);
        case dto_1.DailyMovementExceptionSortBy.LatestEventTime:
          return direction * compareText(left.latestEventTime, right.latestEventTime);
        case dto_1.DailyMovementExceptionSortBy.LateByMinutes:
        case dto_1.DailyMovementExceptionSortBy.MinutesOpen:
          return direction * compareText(left.checkInTime, right.checkInTime);
        case dto_1.DailyMovementExceptionSortBy.EventDate:
        default:
          return direction * compareText(left.eventDate, right.eventDate);
      }
    });
    return sorted;
  }
  getSessionExceptionTypes(session) {
    const types = [];
    if (session.checkInRecords.some((record) => record.status === client_1.AttendanceStatus.Late)) {
      types.push(dto_1.DailyMovementExceptionType.LateArrival);
    }
    if (session.checkInRecords.length > 0 && session.checkOutRecords.length === 0) {
      types.push(dto_1.DailyMovementExceptionType.MissingCheckout);
      types.push(dto_1.DailyMovementExceptionType.IncompleteMovement);
    }
    if (session.checkInRecords.length === 0 && session.checkOutRecords.length > 0) {
      types.push(dto_1.DailyMovementExceptionType.CheckoutWithoutCheckin);
      types.push(dto_1.DailyMovementExceptionType.IncompleteMovement);
    }
    if (session.checkInRecords.length > 1) {
      types.push(dto_1.DailyMovementExceptionType.DuplicateCheckin);
      types.push(dto_1.DailyMovementExceptionType.IncompleteMovement);
    }
    if (session.checkOutRecords.length > 1) {
      types.push(dto_1.DailyMovementExceptionType.DuplicateCheckout);
      types.push(dto_1.DailyMovementExceptionType.IncompleteMovement);
    }
    return [...new Set(types)];
  }
  resolveDailyMovementSeverity(exceptionType) {
    if (
      exceptionType === dto_1.DailyMovementExceptionType.MissingCheckout ||
      exceptionType === dto_1.DailyMovementExceptionType.CheckoutWithoutCheckin ||
      exceptionType === dto_1.DailyMovementExceptionType.IncompleteMovement
    ) {
      return 'critical';
    }
    return 'warning';
  }
  getDailyMovementReason(exceptionType) {
    switch (exceptionType) {
      case dto_1.DailyMovementExceptionType.LateArrival:
        return 'Late arrival was recorded for this movement session.';
      case dto_1.DailyMovementExceptionType.MissingCheckout:
        return 'A check-in exists without a matching checkout.';
      case dto_1.DailyMovementExceptionType.CheckoutWithoutCheckin:
        return 'A checkout was recorded without a matching check-in.';
      case dto_1.DailyMovementExceptionType.DuplicateCheckin:
        return 'Multiple check-ins were recorded for the same movement session.';
      case dto_1.DailyMovementExceptionType.DuplicateCheckout:
        return 'Multiple checkouts were recorded for the same movement session.';
      case dto_1.DailyMovementExceptionType.IncompleteMovement:
      default:
        return 'The movement session is incomplete and needs operational review.';
    }
  }
  async getClassSessionSummary(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassSessionFilters(query, currentUser, currentSchoolId);
    const [timetables, records] = await Promise.all([
      this.getClassSessionTimetableScopes(normalized),
      this.getClassSessionAttendanceRecords(normalized),
    ]);
    const scheduledSessions = this.buildScheduledClassSessions(
      timetables,
      normalized.dateFrom,
      normalized.dateTo,
    );
    const summary = this.buildClassSessionSummaryData(timetables, scheduledSessions, records);
    return {
      metadata: this.buildClassSessionMetadata(normalized),
      summary,
      alerts: this.buildClassSessionAlerts(summary, normalized.threshold),
    };
  }
  async getClassSessionByTimetable(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassSessionFilters(query, currentUser, currentSchoolId);
    const [timetables, records] = await Promise.all([
      this.getClassSessionTimetableScopes(normalized),
      this.getClassSessionAttendanceRecords(normalized),
    ]);
    const scheduledSessions = this.buildScheduledClassSessions(
      timetables,
      normalized.dateFrom,
      normalized.dateTo,
    );
    const summary = this.buildClassSessionSummaryData(timetables, scheduledSessions, records);
    const rows = this.sortClassSessionTimetableRows(
      this.buildClassSessionTimetableRows(timetables, scheduledSessions, records),
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = rows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildClassSessionMetadata(normalized),
      summary,
      rows: rows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildClassSessionAlerts(summary, normalized.threshold),
    };
  }
  async getClassSessionMarkingCompletion(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassSessionFilters(query, currentUser, currentSchoolId);
    const [timetables, records] = await Promise.all([
      this.getClassSessionTimetableScopes(normalized),
      this.getClassSessionAttendanceRecords(normalized),
    ]);
    const scheduledSessions = this.buildScheduledClassSessions(
      timetables,
      normalized.dateFrom,
      normalized.dateTo,
    );
    const summary = this.buildClassSessionSummaryData(timetables, scheduledSessions, records);
    const rows = this.sortClassSessionTimetableRows(
      this.buildClassSessionTimetableRows(timetables, scheduledSessions, records),
      dto_1.ClassSessionTimetableSortBy.CoverageRate,
      dto_1.ReportSortOrder.Desc,
    );
    const total = rows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    return {
      metadata: this.buildClassSessionMetadata({
        ...normalized,
        sortBy: dto_1.ClassSessionTimetableSortBy.CoverageRate,
        sortOrder: dto_1.ReportSortOrder.Desc,
      }),
      summary,
      rows: rows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: dto_1.ClassSessionTimetableSortBy.CoverageRate,
        sortOrder: dto_1.ReportSortOrder.Desc,
      },
      alerts: this.buildClassSessionAlerts(summary, normalized.threshold),
    };
  }
  async getClassSessionStudents(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassSessionStudentsFilters(
      query,
      currentUser,
      currentSchoolId,
    );
    const [timetable, records] = await Promise.all([
      this.getClassSessionTimetableScopeById(
        normalized.timetableId,
        normalized.schoolId,
        normalized.teacherScopedTimetableIds,
      ),
      this.getClassSessionAttendanceRecords({
        ...normalized,
        dateFrom: normalized.sessionDate,
        dateTo: normalized.sessionDate,
      }),
    ]);
    const students = timetable.classId
      ? await this.getClassStudentsScope(
          timetable.classId,
          normalized.schoolId,
          normalized.academicYearId || timetable.academicYearId,
        )
      : [];
    const allRows = this.buildClassSessionStudentRows(students, records);
    const filteredRows = normalized.attendanceStatus
      ? allRows.filter((row) => row.status === normalized.attendanceStatus)
      : allRows;
    const sortedRows = this.sortClassSessionStudentRows(
      filteredRows,
      normalized.sortBy,
      normalized.sortOrder,
    );
    const total = sortedRows.length;
    const startIndex = (normalized.page - 1) * normalized.limit;
    const summary = this.buildClassSessionStudentsSummary(
      timetable,
      students,
      allRows,
      normalized.sessionDate,
    );
    return {
      metadata: this.buildClassSessionStudentsMetadata(normalized),
      summary,
      rows: sortedRows.slice(startIndex, startIndex + normalized.limit),
      pagination: {
        page: normalized.page,
        limit: normalized.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / normalized.limit),
        sortBy: normalized.sortBy,
        sortOrder: normalized.sortOrder,
      },
      alerts: this.buildClassSessionStudentAlerts(summary, normalized.threshold),
    };
  }
  async normalizeClassSessionFilters(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeBaseFilters(
      {
        ...query,
        contextType: client_1.AttendanceContextType.CLASS_SESSION,
      },
      currentUser,
      currentSchoolId,
    );
    const teacherScopedTimetableIds = await this.getTeacherScopedTimetableIds(
      normalized.schoolId,
      currentUser,
      query,
    );
    return {
      ...normalized,
      contextType: client_1.AttendanceContextType.CLASS_SESSION,
      gradeLevelId: query.gradeLevelId,
      classId: query.classId,
      page: query.page || 1,
      limit: query.limit || 20,
      sortBy: query.sortBy || dto_1.ClassSessionTimetableSortBy.CoverageRate,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Desc,
      teacherScopedTimetableIds,
    };
  }
  async normalizeClassSessionStudentsFilters(query, currentUser, currentSchoolId) {
    const normalized = await this.normalizeClassSessionFilters(query, currentUser, currentSchoolId);
    const sessionDate = this.startOfDay(new Date(query.sessionDate));
    if (Number.isNaN(sessionDate.getTime())) {
      throw new common_1.BadRequestException('sessionDate is required');
    }
    if (
      sessionDate < this.startOfDay(normalized.dateFrom) ||
      sessionDate > this.startOfDay(normalized.dateTo)
    ) {
      throw new common_1.BadRequestException('sessionDate must be inside the selected date range');
    }
    return {
      ...normalized,
      timetableId: query.timetableId,
      sessionDate,
      attendanceStatus: query.attendanceStatus,
      sortBy: query.sortBy || dto_1.ClassSessionStudentSortBy.StudentName,
      sortOrder: query.sortOrder || dto_1.ReportSortOrder.Asc,
    };
  }
  async getTeacherScopedTimetableIds(schoolId, currentUser, query) {
    const roles = Array.isArray(currentUser?.roles)
      ? currentUser.roles
      : currentUser?.role
        ? [currentUser.role]
        : [];
    if (!roles.includes('Teacher')) {
      return undefined;
    }
    const teacherId = currentUser?.id || currentUser?.sub;
    if (!teacherId) {
      throw new common_1.ForbiddenException('Teacher context is invalid');
    }
    if (query.teacherId && query.teacherId !== teacherId) {
      throw new common_1.ForbiddenException(
        'Teachers can only access their own class session reports',
      );
    }
    const timetables = await this.prisma.timetables.findMany({
      where: {
        schoolId,
        teacherId,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        ...(query.termId ? { termId: query.termId } : {}),
        ...(query.classId ? { classId: query.classId } : {}),
        ...(query.subjectId ? { subjectId: query.subjectId } : {}),
        ...(query.timetableId ? { id: query.timetableId } : {}),
      },
      select: { id: true },
    });
    if ((query.classId || query.subjectId || query.timetableId) && timetables.length === 0) {
      throw new common_1.ForbiddenException(
        'Teacher does not have access to the requested class session scope',
      );
    }
    return new Set(timetables.map((item) => item.id));
  }
  async getClassSessionTimetableScopes(filters) {
    if (filters.teacherScopedTimetableIds && filters.teacherScopedTimetableIds.size === 0) {
      return [];
    }
    return this.prisma.timetables.findMany({
      where: {
        schoolId: filters.schoolId,
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.termId ? { termId: filters.termId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
        ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
        ...(filters.timetableId ? { id: filters.timetableId } : {}),
        ...(filters.teacherScopedTimetableIds
          ? {
              id: {
                in: [...filters.teacherScopedTimetableIds],
              },
            }
          : {}),
        ...(filters.gradeLevelId
          ? {
              classes: {
                gradeLevelId: filters.gradeLevelId,
              },
            }
          : {}),
      },
      select: {
        id: true,
        classId: true,
        academicYearId: true,
        subjectId: true,
        teacherId: true,
        termId: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        periodNumber: true,
        classes: {
          select: {
            id: true,
            name: true,
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }
  async getClassSessionTimetableScopeById(timetableId, schoolId, teacherScopedTimetableIds) {
    if (teacherScopedTimetableIds && !teacherScopedTimetableIds.has(timetableId)) {
      throw new common_1.ForbiddenException(
        'Teacher does not have access to this timetable session',
      );
    }
    const timetable = await this.prisma.timetables.findFirst({
      where: {
        id: timetableId,
        schoolId,
      },
      select: {
        id: true,
        classId: true,
        subjectId: true,
        teacherId: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        periodNumber: true,
        classes: {
          select: {
            id: true,
            name: true,
          },
        },
        subjects: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
        users: {
          select: {
            id: true,
            fullName: true,
            nameAr: true,
          },
        },
      },
    });
    if (!timetable) {
      throw new common_1.NotFoundException('Timetable not found');
    }
    return timetable;
  }
  async getClassSessionAttendanceRecords(filters) {
    if (filters.teacherScopedTimetableIds && filters.teacherScopedTimetableIds.size === 0) {
      return [];
    }
    const scopedTimetableIds = filters.teacherScopedTimetableIds
      ? [...filters.teacherScopedTimetableIds].filter(
          (value) => !filters.timetableId || value === filters.timetableId,
        )
      : undefined;
    return this.prisma.attendance.findMany({
      where: {
        schoolId: filters.schoolId,
        isDeleted: false,
        contextType: client_1.AttendanceContextType.CLASS_SESSION,
        eventType: client_1.AttendanceEventType.CheckIn,
        ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
        ...(filters.gradeLevelId ? { gradeLevelId: filters.gradeLevelId } : {}),
        ...(filters.classId ? { classId: filters.classId } : {}),
        attendanceDate: {
          gte: this.startOfDay(filters.dateFrom),
          lte: this.startOfDay(filters.dateTo),
        },
        status: filters.attendanceStatus
          ? filters.attendanceStatus
          : { in: AttendanceReportsService_1.INCLUDED_STATUSES },
        ...(filters.timetableId ? { timetableId: filters.timetableId } : {}),
        ...(scopedTimetableIds
          ? {
              timetableId: {
                in: scopedTimetableIds,
              },
            }
          : {}),
        students: {
          schoolId: filters.schoolId,
          isDeleted: false,
          ...(filters.studentId ? { id: filters.studentId } : {}),
        },
        ...(filters.academicYearId ||
        filters.termId ||
        filters.classId ||
        filters.subjectId ||
        filters.teacherId
          ? {
              timetables: {
                ...(filters.academicYearId ? { academicYearId: filters.academicYearId } : {}),
                ...(filters.termId ? { termId: filters.termId } : {}),
                ...(filters.classId ? { classId: filters.classId } : {}),
                ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
                ...(filters.teacherId ? { teacherId: filters.teacherId } : {}),
              },
            }
          : {}),
      },
      select: {
        id: true,
        timetableId: true,
        attendanceDate: true,
        timestamp: true,
        status: true,
        studentId: true,
        academicYearId: true,
        gradeLevelId: true,
        classId: true,
        students: {
          select: {
            id: true,
            users: {
              select: {
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
        classes: { select: { id: true, name: true, nameAr: true } },
        gradeLevels: { select: { id: true, name: true, nameAr: true, stage: true } },
        timetables: {
          select: {
            id: true,
            classId: true,
            subjectId: true,
            teacherId: true,
            dayOfWeek: true,
            startTime: true,
            endTime: true,
            periodNumber: true,
            classes: {
              select: {
                id: true,
                name: true,
              },
            },
            subjects: {
              select: {
                id: true,
                name: true,
                nameAr: true,
              },
            },
            users: {
              select: {
                id: true,
                fullName: true,
                nameAr: true,
              },
            },
          },
        },
      },
      orderBy: [{ attendanceDate: 'asc' }, { timestamp: 'asc' }, { id: 'asc' }],
    }).then((records) => records.map((record) => this.attachSnapshotPlacement(record)));
  }
  buildScheduledClassSessions(timetables, dateFrom, dateTo) {
    const sessions = [];
    let cursor = this.startOfDay(dateFrom);
    const end = this.startOfDay(dateTo);
    while (cursor.getTime() <= end.getTime()) {
      const cursorKey = this.toDateString(cursor);
      const dayKey = this.normalizeDayOfWeek(cursor);
      for (const timetable of timetables) {
        if (!timetable.dayOfWeek || this.normalizeDayOfWeek(timetable.dayOfWeek) !== dayKey) {
          continue;
        }
        sessions.push({
          timetableId: timetable.id,
          sessionDate: cursorKey,
        });
      }
      cursor = new Date(cursor.getTime() + 86_400_000);
    }
    return sessions;
  }
  buildClassSessionSummaryData(timetables, scheduledSessions, records) {
    const markedKeys = new Set(
      records
        .filter((record) => record.timetableId && record.attendanceDate)
        .map((record) => `${record.timetableId}:${this.toDateString(record.attendanceDate)}`),
    );
    const metrics = this.calculateMetrics(records);
    const totalScheduledSessions = scheduledSessions.length;
    const markedSessions = markedKeys.size;
    const coverageRate =
      totalScheduledSessions === 0
        ? 0
        : this.round((markedSessions / totalScheduledSessions) * 100);
    return {
      totalScheduledSessions,
      markedSessions,
      unmarkedSessions: Math.max(totalScheduledSessions - markedSessions, 0),
      coverageRate,
      totalRecords: metrics.totalRecords,
      presentCount: metrics.presentCount,
      absentCount: metrics.absentCount,
      lateCount: metrics.lateCount,
      excusedCount: metrics.excusedCount,
      totalTimetables: timetables.length,
    };
  }
  buildClassSessionTimetableRows(timetables, scheduledSessions, records) {
    const scheduledByTimetable = new Map();
    for (const session of scheduledSessions) {
      const list = scheduledByTimetable.get(session.timetableId);
      if (list) {
        list.push(session.sessionDate);
      } else {
        scheduledByTimetable.set(session.timetableId, [session.sessionDate]);
      }
    }
    const recordsByTimetable = new Map();
    for (const record of records) {
      if (!record.timetableId) {
        continue;
      }
      const list = recordsByTimetable.get(record.timetableId);
      if (list) {
        list.push(record);
      } else {
        recordsByTimetable.set(record.timetableId, [record]);
      }
    }
    return timetables.map((timetable) => {
      const scheduledDates = scheduledByTimetable.get(timetable.id) || [];
      const timetableRecords = recordsByTimetable.get(timetable.id) || [];
      const markedKeys = new Set(
        timetableRecords
          .filter((record) => record.attendanceDate)
          .map((record) => this.toDateString(record.attendanceDate)),
      );
      const metrics = this.calculateMetrics(timetableRecords);
      const coverageRate =
        scheduledDates.length === 0
          ? 0
          : this.round((markedKeys.size / scheduledDates.length) * 100);
      const latestMarkedDate = timetableRecords.length
        ? this.toDateString(
            timetableRecords.reduce((latest, current) => {
              const currentDate = current.attendanceDate || current.timestamp;
              return !latest || currentDate > latest ? currentDate : latest;
            }, null),
          )
        : null;
      return {
        timetableId: timetable.id,
        classId: timetable.classId || null,
        className: timetable.classes?.name || null,
        subjectId: timetable.subjectId || null,
        subjectName: timetable.subjects?.name || timetable.subjects?.nameAr || null,
        teacherId: timetable.teacherId || null,
        teacherName: timetable.users?.fullName || timetable.users?.nameAr || null,
        dayOfWeek: timetable.dayOfWeek || null,
        startTime: this.formatTimeOnly(timetable.startTime),
        endTime: this.formatTimeOnly(timetable.endTime),
        periodNumber: timetable.periodNumber ?? null,
        scheduledSessions: scheduledDates.length,
        markedSessions: markedKeys.size,
        unmarkedSessions: Math.max(scheduledDates.length - markedKeys.size, 0),
        coverageRate,
        totalRecords: metrics.totalRecords,
        presentCount: metrics.presentCount,
        absentCount: metrics.absentCount,
        lateCount: metrics.lateCount,
        excusedCount: metrics.excusedCount,
        latestMarkedDate,
      };
    });
  }
  buildClassSessionStudentRows(students, records) {
    const recordByStudentId = new Map();
    for (const record of records) {
      if (!recordByStudentId.has(record.studentId)) {
        recordByStudentId.set(record.studentId, record);
      }
    }
    return students.map((student) => {
      const record = recordByStudentId.get(student.id);
      return {
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.users?.fullName?.trim() || student.users?.nameAr?.trim() || student.id,
        status: record?.status || null,
        isMarked: Boolean(record),
        attendanceId: record?.id || null,
        recordTimestamp: record?.timestamp ? this.toDateTimeString(record.timestamp) : null,
      };
    });
  }
  buildClassSessionStudentsSummary(timetable, students, rows, sessionDate) {
    const markedRows = rows.filter((row) => row.isMarked);
    const statusCounts = markedRows.reduce(
      (acc, row) => {
        if (row.status === client_1.AttendanceStatus.Present) {
          acc.presentCount += 1;
        } else if (row.status === client_1.AttendanceStatus.Absent) {
          acc.absentCount += 1;
        } else if (row.status === client_1.AttendanceStatus.Late) {
          acc.lateCount += 1;
        } else if (row.status === client_1.AttendanceStatus.Excused) {
          acc.excusedCount += 1;
        }
        return acc;
      },
      {
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
        excusedCount: 0,
      },
    );
    const totalStudents = students.length;
    const markedStudents = markedRows.length;
    return {
      timetableId: timetable.id,
      sessionDate: this.toDateString(sessionDate),
      className: timetable.classes?.name || null,
      subjectName: timetable.subjects?.name || timetable.subjects?.nameAr || null,
      teacherName: timetable.users?.fullName || timetable.users?.nameAr || null,
      totalStudents,
      markedStudents,
      unmarkedStudents: Math.max(totalStudents - markedStudents, 0),
      coverageRate: totalStudents === 0 ? 0 : this.round((markedStudents / totalStudents) * 100),
      presentCount: statusCounts.presentCount,
      absentCount: statusCounts.absentCount,
      lateCount: statusCounts.lateCount,
      excusedCount: statusCounts.excusedCount,
    };
  }
  sortClassSessionTimetableRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      const compareText = (a, b) => (a || '').localeCompare(b || '');
      switch (sortBy) {
        case dto_1.ClassSessionTimetableSortBy.MarkedSessions:
          return direction * (left.markedSessions - right.markedSessions);
        case dto_1.ClassSessionTimetableSortBy.ScheduledSessions:
          return direction * (left.scheduledSessions - right.scheduledSessions);
        case dto_1.ClassSessionTimetableSortBy.SubjectName:
          return direction * compareText(left.subjectName, right.subjectName);
        case dto_1.ClassSessionTimetableSortBy.TeacherName:
          return direction * compareText(left.teacherName, right.teacherName);
        case dto_1.ClassSessionTimetableSortBy.ClassName:
          return direction * compareText(left.className, right.className);
        case dto_1.ClassSessionTimetableSortBy.LatestMarkedDate:
          return direction * compareText(left.latestMarkedDate, right.latestMarkedDate);
        case dto_1.ClassSessionTimetableSortBy.CoverageRate:
        default:
          return direction * (left.coverageRate - right.coverageRate);
      }
    });
  }
  sortClassSessionStudentRows(rows, sortBy, sortOrder) {
    const direction = sortOrder === dto_1.ReportSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case dto_1.ClassSessionStudentSortBy.Status:
          return direction * (left.status || '').localeCompare(right.status || '');
        case dto_1.ClassSessionStudentSortBy.IsMarked:
          return direction * (Number(left.isMarked) - Number(right.isMarked));
        case dto_1.ClassSessionStudentSortBy.StudentName:
        default:
          return direction * left.studentName.localeCompare(right.studentName);
      }
    });
  }
  buildClassSessionMetadata(filters) {
    return {
      reportKey: 'attendance.class-session',
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        gradeLevelId: filters.gradeLevelId,
        classId: filters.classId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        timetableId: filters.timetableId,
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      },
    };
  }
  buildClassSessionStudentsMetadata(filters) {
    return {
      reportKey: 'attendance.class-session.students',
      generatedAt: new Date(),
      scope: 'class',
      timeGrain: filters.timeGrain,
      filtersApplied: {
        schoolId: filters.schoolId,
        academicYearId: filters.academicYearId,
        termId: filters.termId,
        gradeLevelId: filters.gradeLevelId,
        classId: filters.classId,
        subjectId: filters.subjectId,
        teacherId: filters.teacherId,
        timetableId: filters.timetableId,
        sessionDate: this.toDateString(filters.sessionDate),
        dateFrom: this.toDateString(filters.dateFrom),
        dateTo: this.toDateString(filters.dateTo),
        timeGrain: filters.timeGrain,
        threshold: filters.threshold,
        attendanceStatus: filters.attendanceStatus,
        page: filters.page,
        limit: filters.limit,
        sortBy: filters.sortBy,
        sortOrder: filters.sortOrder,
      },
    };
  }
  buildClassSessionAlerts(summary, threshold) {
    const alerts = [];
    if (summary.totalScheduledSessions === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No scheduled class sessions were found for the selected filters.',
      });
    }
    if (summary.unmarkedSessions > 0) {
      alerts.push({
        level: summary.unmarkedSessions >= 10 ? 'critical' : 'warning',
        code: 'UNMARKED_SESSIONS_PRESENT',
        message: `${summary.unmarkedSessions} scheduled class sessions are still unmarked.`,
      });
    }
    if (summary.coverageRate < threshold) {
      alerts.push({
        level: 'warning',
        code: 'MARKING_COVERAGE_BELOW_THRESHOLD',
        message: `Class session marking coverage is ${summary.coverageRate}% which is below the ${threshold}% threshold.`,
      });
    }
    return alerts.length > 0 ? alerts : undefined;
  }
  buildClassSessionStudentAlerts(summary, threshold) {
    const alerts = [];
    if (summary.totalStudents === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No students were found in the selected timetable session scope.',
      });
    }
    if (summary.unmarkedStudents > 0) {
      alerts.push({
        level: summary.unmarkedStudents >= 10 ? 'critical' : 'warning',
        code: 'UNMARKED_STUDENTS_PRESENT',
        message: `${summary.unmarkedStudents} students do not have a recorded attendance mark for this session.`,
      });
    }
    if (summary.coverageRate < threshold) {
      alerts.push({
        level: 'warning',
        code: 'MARKING_COVERAGE_BELOW_THRESHOLD',
        message: `Session marking coverage is ${summary.coverageRate}% which is below the ${threshold}% threshold.`,
      });
    }
    return alerts.length > 0 ? alerts : undefined;
  }
  normalizeDayOfWeek(value) {
    if (value instanceof Date) {
      return value.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' }).toUpperCase();
    }
    return String(value || '')
      .trim()
      .replace(/\s+/g, '')
      .toUpperCase();
  }
  formatTimeOnly(value) {
    if (!value) {
      return null;
    }
    if (value instanceof Date) {
      return value.toISOString().slice(11, 16);
    }
    return String(value);
  }
  getStudentName(student) {
    return student.users?.fullName?.trim() || student.users?.nameAr?.trim() || student.id;
  }
  getRecordDate(record) {
    return record.contextType === client_1.AttendanceContextType.CLASS_SESSION &&
      record.attendanceDate
      ? this.startOfDay(record.attendanceDate)
      : this.startOfDay(record.timestamp);
  }
  getBucket(date, timeGrain) {
    if (timeGrain === dto_1.AttendanceOverviewTimeGrain.Month) {
      const month = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
      return { key: month, label: month };
    }
    if (timeGrain === dto_1.AttendanceOverviewTimeGrain.Week) {
      const start = this.startOfWeek(date);
      const key = this.toDateString(start);
      return {
        key,
        label: `Week of ${key}`,
      };
    }
    const key = this.toDateString(date);
    return { key, label: key };
  }
  startOfWeek(date) {
    const clone = this.startOfDay(date);
    const day = clone.getUTCDay();
    const diff = day === 0 ? -6 : 1 - day;
    clone.setUTCDate(clone.getUTCDate() + diff);
    return clone;
  }
  startOfDay(date) {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }
  endOfDay(date) {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }
  toDateString(date) {
    return this.startOfDay(date).toISOString().split('T')[0];
  }
  toDateTimeString(date) {
    return date ? date.toISOString() : null;
  }
  round(value) {
    return Math.round(value * 100) / 100;
  }
};
exports.AttendanceReportsService = AttendanceReportsService;
exports.AttendanceReportsService =
  AttendanceReportsService =
  AttendanceReportsService_1 =
    __decorate(
      [
        (0, common_1.Injectable)(),
        __metadata('design:paramtypes', [
          prisma_service_1.PrismaService,
          logger_service_1.AppLoggerService,
        ]),
      ],
      AttendanceReportsService,
    );
export { AttendanceReportsService };
//# sourceMappingURL=attendance-reports.service.js.map
