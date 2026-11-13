import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  AcademicOperationsDetailsSortBy,
  AcademicOperationsDetailsSortOrder,
  AcademicOperationsOverviewTimeGrain,
  QueryAcademicOperationsOverviewDto,
} from './dto';
import {
  AcademicOperationsClassBreakdownEntity,
  AcademicOperationsGapRowEntity,
  AcademicOperationsOverviewBreakdownEntity,
  AcademicOperationsOverviewBreakdownResponseEntity,
  AcademicOperationsOverviewDetailsResponseEntity,
  AcademicOperationsOverviewResponseEntity,
  AcademicOperationsOverviewSummaryEntity,
  AcademicOperationsOverviewTrendResponseEntity,
  AcademicOperationsReportAlertEntity,
  AcademicOperationsReportMetadataEntity,
  AcademicOperationsSubjectBreakdownEntity,
  AcademicOperationsTrendPointEntity,
} from './entities';

type InternalClassRecord = {
  id: string;
  name: string;
  gradeLevelName: string | null;
};

type InternalSubjectRecord = {
  id: string;
  name: string;
  nameAr: string | null;
};

type InternalContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: AcademicOperationsOverviewTimeGrain;
  sortBy: AcademicOperationsDetailsSortBy;
  sortOrder: AcademicOperationsDetailsSortOrder;
  page: number;
  limit: number;
  classes: InternalClassRecord[];
  subjects: InternalSubjectRecord[];
  teacherCount: number;
  classSubjects: { classId: string; subjectId: string; teacherId: string }[];
  teacherSubjects: { teacherId: string; subjectId: string }[];
  timetables: {
    id: string;
    classId: string | null;
    subjectId: string | null;
    teacherId: string | null;
    status: string | null;
  }[];
  dateRange: {
    dateFrom: Date;
    dateTo: Date;
  };
};

@Injectable()
export class AcademicOperationsReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(AcademicOperationsReportsService.name);
  }

  async getOverview(
    query: QueryAcademicOperationsOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<AcademicOperationsOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'academic-operations-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryAcademicOperationsOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<AcademicOperationsOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const trend = await this.buildTrend(context, query);

    return {
      metadata: this.buildMetadata(context, 'academic-operations-overview-trend'),
      summary,
      trend,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryAcademicOperationsOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<AcademicOperationsOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'academic-operations-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QueryAcademicOperationsOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<AcademicOperationsOverviewDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.sortGapRows(this.buildGapRows(context), context.sortBy, context.sortOrder);

    const total = rows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'academic-operations-overview-details'),
      summary,
      rows: rows.slice(start, start + context.limit),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages,
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QueryAcademicOperationsOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<InternalContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const dateRange = await this.resolveDateRange(query, schoolId);

    const classWhere: Prisma.ClassesWhereInput = {
      schoolId,
      isDeleted: false,
      ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
      ...(query.classId ? { id: query.classId } : {}),
    };

    const subjectWhere: Prisma.SubjectsWhereInput = {
      schoolId,
      isDeleted: false,
      ...(query.subjectId ? { id: query.subjectId } : {}),
    };

    const teacherWhere: Prisma.TeachersWhereInput = {
      schoolId,
      isDeleted: false,
      ...(query.teacherId ? { userId: query.teacherId } : {}),
    };

    const classSubjectWhere: Prisma.ClassSubjectsWhereInput = {
      schoolId,
      ...(query.classId ? { classId: query.classId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.teacherId ? { teacherId: query.teacherId } : {}),
      ...(query.gradeLevelId
        ? {
            classes: {
              gradeLevelId: query.gradeLevelId,
              isDeleted: false,
            },
          }
        : {}),
    };

    const teacherSubjectWhere: Prisma.TeacherSubjectsWhereInput = {
      schoolId,
      isDeleted: false,
      isActive: true,
      ...(query.teacherId ? { teacherId: query.teacherId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
    };

    const timetableWhere: Prisma.TimetablesWhereInput = {
      schoolId,
      ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      ...(query.termId ? { termId: query.termId } : {}),
      ...(query.classId ? { classId: query.classId } : {}),
      ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      ...(query.teacherId ? { teacherId: query.teacherId } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.gradeLevelId
        ? {
            classes: {
              gradeLevelId: query.gradeLevelId,
              isDeleted: false,
            },
          }
        : {}),
    };

    const [classes, subjects, teacherCount, classSubjects, teacherSubjects, timetables] =
      await Promise.all([
        this.prisma.classes.findMany({
          where: classWhere,
          select: {
            id: true,
            name: true,
            gradeLevels: { select: { name: true } },
          },
          orderBy: { name: 'asc' },
        }),
        this.prisma.subjects.findMany({
          where: subjectWhere,
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
          orderBy: { name: 'asc' },
        }),
        this.prisma.teachers.count({ where: teacherWhere }),
        this.prisma.classSubjects.findMany({
          where: classSubjectWhere,
          select: {
            classId: true,
            subjectId: true,
            teacherId: true,
          },
        }),
        this.prisma.teacherSubjects.findMany({
          where: teacherSubjectWhere,
          select: {
            teacherId: true,
            subjectId: true,
          },
        }),
        this.prisma.timetables.findMany({
          where: timetableWhere,
          select: {
            id: true,
            classId: true,
            subjectId: true,
            teacherId: true,
            status: true,
          },
        }),
      ]);

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: dateRange.dateFrom.toISOString().slice(0, 10),
        dateTo: dateRange.dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? AcademicOperationsOverviewTimeGrain.Week,
      sortBy: query.sortBy ?? AcademicOperationsDetailsSortBy.Severity,
      sortOrder: query.sortOrder ?? AcademicOperationsDetailsSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      classes: classes.map((item) => ({
        id: item.id,
        name: item.name,
        gradeLevelName: item.gradeLevels?.name || null,
      })),
      subjects: subjects.map((item) => ({
        id: item.id,
        name: item.name,
        nameAr: item.nameAr || null,
      })),
      teacherCount,
      classSubjects,
      teacherSubjects,
      timetables: timetables.map((item) => ({
        id: item.id,
        classId: item.classId ?? null,
        subjectId: item.subjectId ?? null,
        teacherId: item.teacherId ?? null,
        status: item.status ?? null,
      })),
      dateRange,
    };
  }

  private buildSummary(context: InternalContext): AcademicOperationsOverviewSummaryEntity {
    const totalClasses = context.classes.length;
    const totalSubjects = context.subjects.length;

    const classIdsWithSubjectMap = new Set(context.classSubjects.map((item) => item.classId));
    const classIdsWithTimetable = new Set(
      context.timetables.filter((item) => item.classId).map((item) => item.classId as string),
    );
    const subjectIdsWithTeacherAllocation = new Set(
      context.teacherSubjects.map((item) => item.subjectId),
    );

    const classesWithSubjectMap = context.classes.filter((item) =>
      classIdsWithSubjectMap.has(item.id),
    ).length;
    const classesWithTimetable = context.classes.filter((item) =>
      classIdsWithTimetable.has(item.id),
    ).length;
    const subjectsWithTeacherAllocation = context.subjects.filter((item) =>
      subjectIdsWithTeacherAllocation.has(item.id),
    ).length;

    const classSubjectCompletenessRate =
      totalClasses === 0 ? 0 : this.toPercent((classesWithSubjectMap / totalClasses) * 100);
    const timetableCoverageRate =
      totalClasses === 0 ? 0 : this.toPercent((classesWithTimetable / totalClasses) * 100);
    const teacherSubjectCoverageRate =
      totalSubjects === 0
        ? 0
        : this.toPercent((subjectsWithTeacherAllocation / totalSubjects) * 100);

    const readinessScore = this.toPercent(
      (classSubjectCompletenessRate + timetableCoverageRate + teacherSubjectCoverageRate) / 3,
    );

    const classesWithoutSubjectMap = Math.max(totalClasses - classesWithSubjectMap, 0);
    const classesWithoutTimetable = Math.max(totalClasses - classesWithTimetable, 0);
    const subjectsWithoutTeacherAllocation = Math.max(
      totalSubjects - subjectsWithTeacherAllocation,
      0,
    );

    return {
      totalClasses,
      totalSubjects,
      totalTeachers: context.teacherCount,
      totalClassSubjectLinks: context.classSubjects.length,
      totalTeacherSubjectLinks: context.teacherSubjects.length,
      totalTimetableSlots: context.timetables.length,
      activeTimetableSlots: context.timetables.filter(
        (item) => (item.status || '').toLowerCase() === 'active',
      ).length,
      classesWithSubjectMap,
      classesWithoutSubjectMap,
      classesWithTimetable,
      classesWithoutTimetable,
      subjectsWithTeacherAllocation,
      subjectsWithoutTeacherAllocation,
      classSubjectCompletenessRate,
      timetableCoverageRate,
      teacherSubjectCoverageRate,
      readinessScore,
      totalOperationalGaps:
        classesWithoutSubjectMap + classesWithoutTimetable + subjectsWithoutTeacherAllocation,
    };
  }

  private buildBreakdown(context: InternalContext): AcademicOperationsOverviewBreakdownEntity {
    const subjectLinksByClass = new Map<string, number>();
    const timetableByClass = new Map<string, number>();
    const classLinksBySubject = new Map<string, number>();
    const teacherAllocationsBySubject = new Map<string, number>();
    const timetableBySubject = new Map<string, number>();

    for (const row of context.classSubjects) {
      subjectLinksByClass.set(row.classId, (subjectLinksByClass.get(row.classId) || 0) + 1);
      classLinksBySubject.set(row.subjectId, (classLinksBySubject.get(row.subjectId) || 0) + 1);
    }

    for (const row of context.teacherSubjects) {
      teacherAllocationsBySubject.set(
        row.subjectId,
        (teacherAllocationsBySubject.get(row.subjectId) || 0) + 1,
      );
    }

    for (const row of context.timetables) {
      if (row.classId) {
        timetableByClass.set(row.classId, (timetableByClass.get(row.classId) || 0) + 1);
      }
      if (row.subjectId) {
        timetableBySubject.set(row.subjectId, (timetableBySubject.get(row.subjectId) || 0) + 1);
      }
    }

    const byClass: AcademicOperationsClassBreakdownEntity[] = context.classes.map((item) => {
      const subjectLinks = subjectLinksByClass.get(item.id) || 0;
      const timetableSlots = timetableByClass.get(item.id) || 0;

      let readiness: 'ready' | 'warning' | 'critical' = 'ready';
      if (subjectLinks === 0 || timetableSlots === 0) readiness = 'critical';
      else if (timetableSlots < subjectLinks) readiness = 'warning';

      return {
        classId: item.id,
        className: item.name,
        gradeLevelName: item.gradeLevelName,
        subjectLinks,
        timetableSlots,
        readiness,
      };
    });

    const bySubject: AcademicOperationsSubjectBreakdownEntity[] = context.subjects.map((item) => {
      const classLinks = classLinksBySubject.get(item.id) || 0;
      const teacherAllocations = teacherAllocationsBySubject.get(item.id) || 0;
      const timetableSlots = timetableBySubject.get(item.id) || 0;

      let readiness: 'ready' | 'warning' | 'critical' = 'ready';
      if (classLinks > 0 && teacherAllocations === 0) readiness = 'critical';
      else if (classLinks > 0 && timetableSlots === 0) readiness = 'warning';

      return {
        subjectId: item.id,
        subjectName: item.name,
        subjectNameAr: item.nameAr,
        classLinks,
        teacherAllocations,
        timetableSlots,
        readiness,
      };
    });

    return {
      byClass: byClass.sort((a, b) => b.subjectLinks - a.subjectLinks),
      bySubject: bySubject.sort((a, b) => b.classLinks - a.classLinks),
    };
  }

  private async buildTrend(
    context: InternalContext,
    query: QueryAcademicOperationsOverviewDto,
  ): Promise<AcademicOperationsTrendPointEntity[]> {
    const bucketMap = new Map<
      string,
      {
        timetableSlotsCreated: number;
        classSubjectLinksCreated: number;
        teacherSubjectLinksCreated: number;
      }
    >();

    const [timetableRows, classSubjectRows, teacherSubjectRows] = await Promise.all([
      this.prisma.timetables.findMany({
        where: {
          schoolId: context.schoolId,
          createdAt: {
            gte: context.dateRange.dateFrom,
            lte: context.dateRange.dateTo,
          },
          ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
          ...(query.termId ? { termId: query.termId } : {}),
          ...(query.classId ? { classId: query.classId } : {}),
          ...(query.subjectId ? { subjectId: query.subjectId } : {}),
          ...(query.teacherId ? { teacherId: query.teacherId } : {}),
          ...(query.status ? { status: query.status } : {}),
          ...(query.gradeLevelId
            ? {
                classes: {
                  gradeLevelId: query.gradeLevelId,
                  isDeleted: false,
                },
              }
            : {}),
        },
        select: { createdAt: true },
      }),
      this.prisma.classSubjects.findMany({
        where: {
          schoolId: context.schoolId,
          createdAt: {
            gte: context.dateRange.dateFrom,
            lte: context.dateRange.dateTo,
          },
          ...(query.classId ? { classId: query.classId } : {}),
          ...(query.subjectId ? { subjectId: query.subjectId } : {}),
          ...(query.teacherId ? { teacherId: query.teacherId } : {}),
          ...(query.gradeLevelId
            ? {
                classes: {
                  gradeLevelId: query.gradeLevelId,
                  isDeleted: false,
                },
              }
            : {}),
        },
        select: { createdAt: true },
      }),
      this.prisma.teacherSubjects.findMany({
        where: {
          schoolId: context.schoolId,
          createdAt: {
            gte: context.dateRange.dateFrom,
            lte: context.dateRange.dateTo,
          },
          isDeleted: false,
          isActive: true,
          ...(query.teacherId ? { teacherId: query.teacherId } : {}),
          ...(query.subjectId ? { subjectId: query.subjectId } : {}),
        },
        select: { createdAt: true },
      }),
    ]);

    for (const row of timetableRows) {
      if (!row.createdAt) continue;
      this.addTrendBucket(bucketMap, row.createdAt, context.timeGrain, 'timetableSlotsCreated');
    }
    for (const row of classSubjectRows) {
      this.addTrendBucket(bucketMap, row.createdAt, context.timeGrain, 'classSubjectLinksCreated');
    }
    for (const row of teacherSubjectRows) {
      this.addTrendBucket(
        bucketMap,
        row.createdAt,
        context.timeGrain,
        'teacherSubjectLinksCreated',
      );
    }

    return Array.from(bucketMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, counts]) => ({
        bucketKey,
        label: this.getBucketLabel(bucketKey, context.timeGrain),
        ...counts,
      }));
  }

  private buildGapRows(context: InternalContext): AcademicOperationsGapRowEntity[] {
    const rows: AcademicOperationsGapRowEntity[] = [];

    const classIdsWithSubjectMap = new Set(context.classSubjects.map((item) => item.classId));
    const classIdsWithTimetable = new Set(
      context.timetables.filter((item) => item.classId).map((item) => item.classId as string),
    );
    const subjectIdsWithTeacherAllocation = new Set(
      context.teacherSubjects.map((item) => item.subjectId),
    );

    for (const classRecord of context.classes) {
      if (!classIdsWithSubjectMap.has(classRecord.id)) {
        rows.push({
          gapType: 'CLASS_WITHOUT_SUBJECTS',
          severity: 'critical',
          entityId: classRecord.id,
          entityName: classRecord.name,
          gradeLevelName: classRecord.gradeLevelName,
          classId: classRecord.id,
          subjectId: null,
          gapValue: 1,
          message: `Class ${classRecord.name} has no class-subject mapping.`,
        });
      }

      if (!classIdsWithTimetable.has(classRecord.id)) {
        rows.push({
          gapType: 'CLASS_WITHOUT_TIMETABLE',
          severity: 'warning',
          entityId: classRecord.id,
          entityName: classRecord.name,
          gradeLevelName: classRecord.gradeLevelName,
          classId: classRecord.id,
          subjectId: null,
          gapValue: 1,
          message: `Class ${classRecord.name} has no timetable slots.`,
        });
      }
    }

    for (const subjectRecord of context.subjects) {
      if (!subjectIdsWithTeacherAllocation.has(subjectRecord.id)) {
        rows.push({
          gapType: 'SUBJECT_WITHOUT_TEACHER_ALLOCATION',
          severity: 'critical',
          entityId: subjectRecord.id,
          entityName: subjectRecord.name,
          gradeLevelName: null,
          classId: null,
          subjectId: subjectRecord.id,
          gapValue: 1,
          message: `Subject ${subjectRecord.name} has no active teacher allocation.`,
        });
      }
    }

    return rows;
  }

  private sortGapRows(
    rows: AcademicOperationsGapRowEntity[],
    sortBy: AcademicOperationsDetailsSortBy,
    sortOrder: AcademicOperationsDetailsSortOrder,
  ): AcademicOperationsGapRowEntity[] {
    const direction = sortOrder === AcademicOperationsDetailsSortOrder.Asc ? 1 : -1;

    const severityRank: Record<string, number> = {
      critical: 3,
      warning: 2,
      info: 1,
    };

    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case AcademicOperationsDetailsSortBy.GapType:
          return left.gapType.localeCompare(right.gapType) * direction;
        case AcademicOperationsDetailsSortBy.EntityName:
          return left.entityName.localeCompare(right.entityName) * direction;
        case AcademicOperationsDetailsSortBy.GradeLevelName:
          return (left.gradeLevelName || '').localeCompare(right.gradeLevelName || '') * direction;
        case AcademicOperationsDetailsSortBy.Severity:
        default:
          return (severityRank[left.severity] - severityRank[right.severity]) * direction;
      }
    });
  }

  private buildAlerts(
    summary: AcademicOperationsOverviewSummaryEntity,
  ): AcademicOperationsReportAlertEntity[] {
    const alerts: AcademicOperationsReportAlertEntity[] = [];

    if (summary.totalClasses === 0 || summary.totalSubjects === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_ACADEMIC_STRUCTURE_DATA',
        message: 'No classes or subjects matched the selected filters.',
      });
      return alerts;
    }

    if (summary.readinessScore < 60) {
      alerts.push({
        level: 'critical',
        code: 'LOW_ACADEMIC_READINESS',
        message: `Academic readiness score is ${summary.readinessScore.toFixed(1)}%.`,
      });
    } else if (summary.readinessScore < 80) {
      alerts.push({
        level: 'warning',
        code: 'MODERATE_ACADEMIC_READINESS',
        message: `Academic readiness score is ${summary.readinessScore.toFixed(1)}%.`,
      });
    }

    if (summary.classesWithoutSubjectMap > 0) {
      alerts.push({
        level: summary.classesWithoutSubjectMap > 3 ? 'critical' : 'warning',
        code: 'CLASS_SUBJECT_GAPS',
        message: `${summary.classesWithoutSubjectMap} classes are missing class-subject mappings.`,
      });
    }

    if (summary.classesWithoutTimetable > 0) {
      alerts.push({
        level: summary.classesWithoutTimetable > 3 ? 'critical' : 'warning',
        code: 'TIMETABLE_GAPS',
        message: `${summary.classesWithoutTimetable} classes are missing timetable slots.`,
      });
    }

    if (summary.subjectsWithoutTeacherAllocation > 0) {
      alerts.push({
        level: summary.subjectsWithoutTeacherAllocation > 3 ? 'critical' : 'warning',
        code: 'TEACHER_SUBJECT_GAPS',
        message: `${summary.subjectsWithoutTeacherAllocation} subjects have no teacher allocation.`,
      });
    }

    return alerts;
  }

  private buildMetadata(
    context: InternalContext,
    reportKey: string,
  ): AcademicOperationsReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private resolveSchoolScope(
    requestedSchoolId: string | undefined,
    user: any,
    currentSchoolId?: string,
  ): string {
    const effectiveSchoolId = requestedSchoolId || currentSchoolId || user?.schoolId;
    if (!effectiveSchoolId) {
      throw new BadRequestException('School scope is required for academic operations reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private async resolveDateRange(
    query: QueryAcademicOperationsOverviewDto,
    schoolId: string,
  ): Promise<{ dateFrom: Date; dateTo: Date }> {
    const dateFrom = this.startOfDay(new Date(query.dateFrom));
    const dateTo = this.endOfDay(new Date(query.dateTo));

    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new BadRequestException('Valid dateFrom and dateTo are required');
    }

    if (dateFrom > dateTo) {
      throw new BadRequestException('dateFrom must be earlier than or equal to dateTo');
    }

    const maxRangeDays = 366;
    const diffDays = Math.ceil((dateTo.getTime() - dateFrom.getTime()) / 86_400_000);
    if (diffDays > maxRangeDays) {
      throw new BadRequestException(
        `Date range cannot exceed ${maxRangeDays} days for academic operations reports`,
      );
    }

    if (query.academicYearId) {
      const year = await this.prisma.academicYears.findFirst({
        where: {
          id: query.academicYearId,
          schoolId,
        },
        select: { id: true },
      });

      if (!year) {
        throw new BadRequestException('Academic year not found for the selected school scope');
      }
    }

    if (query.termId) {
      const term = await this.prisma.academicTerms.findFirst({
        where: {
          id: query.termId,
          schoolId,
          isDeleted: false,
          ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
        },
        select: { id: true },
      });

      if (!term) {
        throw new BadRequestException('Academic term not found for the selected school scope');
      }
    }

    return { dateFrom, dateTo };
  }

  private addTrendBucket(
    bucketMap: Map<
      string,
      {
        timetableSlotsCreated: number;
        classSubjectLinksCreated: number;
        teacherSubjectLinksCreated: number;
      }
    >,
    date: Date,
    grain: AcademicOperationsOverviewTimeGrain,
    key: 'timetableSlotsCreated' | 'classSubjectLinksCreated' | 'teacherSubjectLinksCreated',
  ) {
    const bucketKey = this.getBucketKey(date, grain);
    const existing = bucketMap.get(bucketKey) || {
      timetableSlotsCreated: 0,
      classSubjectLinksCreated: 0,
      teacherSubjectLinksCreated: 0,
    };

    existing[key] += 1;
    bucketMap.set(bucketKey, existing);
  }

  private getBucketKey(date: Date, grain: AcademicOperationsOverviewTimeGrain): string {
    const current = new Date(date);

    if (grain === AcademicOperationsOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === AcademicOperationsOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: AcademicOperationsOverviewTimeGrain): string {
    if (grain === AcademicOperationsOverviewTimeGrain.Month) return bucketKey;
    if (grain === AcademicOperationsOverviewTimeGrain.Week) return `Week of ${bucketKey}`;
    return bucketKey;
  }

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }

  private startOfDay(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private endOfDay(date: Date): Date {
    return new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 23, 59, 59, 999),
    );
  }

  private startOfWeek(date: Date): Date {
    const current = this.startOfDay(date);
    const day = current.getUTCDay() || 7;
    current.setUTCDate(current.getUTCDate() - day + 1);
    return current;
  }
}
