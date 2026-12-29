import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  HomeworkAssignmentsSortBy,
  HomeworkAssignmentsSortOrder,
  HomeworkOverviewStatusFilter,
  HomeworkOverviewTimeGrain,
  QueryHomeworkOverviewDto,
} from './dto';
import {
  HomeworkAssignmentBacklogResponseEntity,
  HomeworkAssignmentBacklogRowEntity,
  HomeworkAssignmentBacklogSummaryEntity,
  HomeworkGradingBacklogResponseEntity,
  HomeworkGradingBacklogRowEntity,
  HomeworkGradingBacklogSummaryEntity,
  HomeworkOverviewAssignmentRowEntity,
  HomeworkOverviewAssignmentsResponseEntity,
  HomeworkOverviewBreakdownEntity,
  HomeworkOverviewBreakdownResponseEntity,
  HomeworkOverviewClassBreakdownEntity,
  HomeworkOverviewResponseEntity,
  HomeworkOverviewSubjectBreakdownEntity,
  HomeworkOverviewSummaryEntity,
  HomeworkOverviewTrendPointEntity,
  HomeworkOverviewTrendResponseEntity,
  HomeworkReportAlertEntity,
  HomeworkReportMetadataEntity,
  HomeworkRiskFollowUpResponseEntity,
  HomeworkRiskFollowUpRowEntity,
  HomeworkStudentDetailAssignmentEntity,
  HomeworkStudentDetailResponseEntity,
  HomeworkStudentSummaryEntity,
  HomeworkStudentSummaryResponseEntity,
  HomeworkTeacherDrilldownResponseEntity,
  HomeworkTeacherDrilldownRowEntity,
  HomeworkTeacherDrilldownSummaryEntity,
} from './entities';

type InternalHomeworkRow = {
  homeworkId: string;
  title: string;
  titleAr: string | null;
  dueDate: Date;
  createdAt: Date;
  classId: string | null;
  className: string | null;
  gradeLevelName: string | null;
  subjectId: string | null;
  subjectName: string | null;
  subjectNameAr: string | null;
  teacherId: string | null;
  teacherName: string | null;
  assignedCount: number;
  submittedCount: number;
  pendingSubmissionCount: number;
  completionRate: number;
  gradedCount: number;
  pendingGradingCount: number;
  gradingRate: number;
  lateSubmissions: number;
  status: HomeworkOverviewStatusFilter;
};

type HomeworkOverviewContext = {
  schoolId: string;
  dateFrom: Date;
  dateTo: Date;
  filtersApplied: Record<string, unknown>;
  timeGrain: HomeworkOverviewTimeGrain;
  page: number;
  limit: number;
  sortBy: HomeworkAssignmentsSortBy;
  sortOrder: HomeworkAssignmentsSortOrder;
  rows: InternalHomeworkRow[];
};

@Injectable()
export class HomeworkReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(HomeworkReportsService.name);
  }

  async getOverview(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    return {
      metadata: this.buildMetadata(context, 'homework-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    return {
      metadata: this.buildMetadata(context, 'homework-overview-trend'),
      summary,
      trend: this.buildTrend(context.rows, context.timeGrain),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    return {
      metadata: this.buildMetadata(context, 'homework-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context.rows),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewAssignments(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkOverviewAssignmentsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const sortedRows = this.sortRows(context.rows, context.sortBy, context.sortOrder);
    const total = sortedRows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'homework-overview-assignments'),
      summary,
      rows: sortedRows
        .slice(start, start + context.limit)
        .map((row) => this.toAssignmentRowEntity(row)),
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

  async getGradingBacklog(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkGradingBacklogResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const rows = await this.buildGradingBacklogRows(context);
    const sortedRows = this.sortGradingBacklogRows(rows, context.sortBy, context.sortOrder);

    return {
      metadata: this.buildMetadata(context, 'homework-operational-grading-backlog'),
      summary: this.buildGradingBacklogSummary(sortedRows),
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getAssignmentBacklog(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkAssignmentBacklogResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const rows = context.rows
      .filter((row) => row.pendingSubmissionCount > 0 || row.completionRate < 80)
      .map((row) => ({
        homeworkId: row.homeworkId,
        title: row.title,
        dueDate: row.dueDate.toISOString().slice(0, 10),
        className: row.className,
        subjectName: row.subjectName,
        teacherName: row.teacherName,
        assignedCount: row.assignedCount,
        submittedCount: row.submittedCount,
        pendingSubmissionCount: row.pendingSubmissionCount,
        completionRate: row.completionRate,
        lateSubmissions: row.lateSubmissions,
      }));
    const sortedRows = this.sortAssignmentBacklogRows(rows, context.sortBy, context.sortOrder);

    return {
      metadata: this.buildMetadata(context, 'homework-operational-assignment-backlog'),
      summary: this.buildAssignmentBacklogSummary(sortedRows),
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getTeacherDrilldown(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkTeacherDrilldownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const rowsByTeacher = new Map<string, InternalHomeworkRow[]>();

    for (const row of context.rows) {
      if (!row.teacherId) continue;
      const grouped = rowsByTeacher.get(row.teacherId) ?? [];
      grouped.push(row);
      rowsByTeacher.set(row.teacherId, grouped);
    }

    const rows: HomeworkTeacherDrilldownRowEntity[] = Array.from(rowsByTeacher.entries()).map(
      ([teacherId, teacherRows]) => {
        const totalHomework = teacherRows.length;
        const totalAssigned = teacherRows.reduce((acc, item) => acc + item.assignedCount, 0);
        const totalSubmitted = teacherRows.reduce((acc, item) => acc + item.submittedCount, 0);
        const pendingSubmissionCount = teacherRows.reduce(
          (acc, item) => acc + item.pendingSubmissionCount,
          0,
        );
        const gradedCount = teacherRows.reduce((acc, item) => acc + item.gradedCount, 0);
        const pendingGradingCount = teacherRows.reduce(
          (acc, item) => acc + item.pendingGradingCount,
          0,
        );
        const lateSubmissions = teacherRows.reduce((acc, item) => acc + item.lateSubmissions, 0);

        return {
          teacherId,
          teacherName: teacherRows[0]?.teacherName || 'Unknown Teacher',
          totalHomework,
          totalAssigned,
          totalSubmitted,
          submissionCompletionRate:
            totalAssigned === 0 ? 0 : this.toPercent((totalSubmitted / totalAssigned) * 100),
          pendingSubmissionCount,
          gradedCount,
          pendingGradingCount,
          gradingProgressRate:
            totalSubmitted === 0 ? 0 : this.toPercent((gradedCount / totalSubmitted) * 100),
          lateSubmissions,
        };
      },
    );
    const sortedRows = rows.sort((left, right) =>
      context.sortOrder === HomeworkAssignmentsSortOrder.Asc
        ? left.teacherName.localeCompare(right.teacherName)
        : right.pendingGradingCount - left.pendingGradingCount,
    );

    return {
      metadata: this.buildMetadata(context, 'homework-operational-teacher-drilldown'),
      summary: this.buildTeacherDrilldownSummary(rows),
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getStudentSummary(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkStudentSummaryResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const rows = await this.buildStudentSummaryRows(context);
    const sortedRows = this.sortStudentSummaryRows(rows, context.sortBy, context.sortOrder);

    return {
      metadata: this.buildMetadata(context, 'homework-operational-student-summary'),
      summary,
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getStudentDetail(
    studentId: string,
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkStudentDetailResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const students = await this.buildStudentSummaryRows(context);
    const selectedStudent = students.find((student) => student.studentId === studentId);

    if (!selectedStudent) {
      throw new BadRequestException('Student has no homework footprint in selected scope');
    }

    const assignmentRows = await this.buildStudentDetailRows(context, selectedStudent.studentId);
    const sortedRows = this.sortStudentDetailRows(
      assignmentRows,
      context.sortBy,
      context.sortOrder,
    );

    return {
      metadata: this.buildMetadata(context, 'homework-operational-student-detail'),
      summary: selectedStudent,
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getRiskFollowUp(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkRiskFollowUpResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context.rows);
    const students = await this.buildStudentSummaryRows(context);
    const rows: HomeworkRiskFollowUpRowEntity[] = students
      .filter((student) => student.riskLevel !== 'low')
      .map((student) => {
        const riskReasons: string[] = [];
        if (student.completionRate < 60) riskReasons.push('low_completion');
        if (student.missingCount >= 3) riskReasons.push('missing_backlog');
        if (student.lateSubmissions >= 3) riskReasons.push('frequent_late');
        if (student.pendingGradingCount >= 5) riskReasons.push('pending_grading_visibility');

        return {
          studentId: student.studentId,
          studentName: student.studentName,
          studentCode: student.studentCode,
          studentNameAr: student.studentNameAr,
          className: student.className,
          missingCount: student.missingCount,
          lateSubmissions: student.lateSubmissions,
          completionRate: student.completionRate,
          riskLevel: student.riskLevel,
          riskReasons,
        };
      });
    const sortedRows = this.sortRiskRows(rows, context.sortOrder);

    return {
      metadata: this.buildMetadata(context, 'homework-operational-risk-follow-up'),
      summary,
      rows: this.paginateRows(sortedRows, context.page, context.limit),
      pagination: this.buildPagination(sortedRows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QueryHomeworkOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<HomeworkOverviewContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const range = await this.resolveDateRange(query, schoolId);
    const effectiveTeacherId = await this.resolveTeacherScope(query.teacherId, user, schoolId);

    const where: Prisma.HomeworkWhereInput = {
      schoolId,
      dueDate: {
        gte: range.dateFrom,
        lte: range.dateTo,
      },
    };

    if (query.classId) where.classId = query.classId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (effectiveTeacherId) where.teacherId = effectiveTeacherId;
    if (query.gradeLevelId) {
      where.class = {
        gradeLevelId: query.gradeLevelId,
      };
    }

    const homeworkRows = await this.prisma.homework.findMany({
      where,
      select: {
        id: true,
        title: true,
        titleAr: true,
        dueDate: true,
        createdAt: true,
        classId: true,
        subjectId: true,
        teacherId: true,
        class: {
          select: {
            name: true,
            gradeLevels: {
              select: { name: true },
            },
          },
        },
        subject: {
          select: {
            name: true,
            nameAr: true,
          },
        },
        teacher: {
          select: {
            users: {
              select: {
                fullName: true,
              },
            },
          },
        },
      },
      orderBy: { dueDate: 'desc' },
    });

    const homeworkIds = homeworkRows.map((row) => row.id);
    const classIds = Array.from(new Set(homeworkRows.map((row) => row.classId).filter(Boolean)));

    const [submittedGrouped, gradedGrouped, lateGrouped, studentsByClass] = await Promise.all([
      this.prisma.homeworkSubmissions.groupBy({
        by: ['homeworkId'],
        where: {
          homeworkId: { in: homeworkIds },
        },
        _count: { _all: true },
      }),
      this.prisma.homeworkSubmissions.groupBy({
        by: ['homeworkId'],
        where: {
          homeworkId: { in: homeworkIds },
          marksObtained: { not: null },
        },
        _count: { _all: true },
      }),
      this.prisma.homeworkSubmissions.groupBy({
        by: ['homeworkId'],
        where: {
          homeworkId: { in: homeworkIds },
          isLate: true,
        },
        _count: { _all: true },
      }),
      this.prisma.students.groupBy({
        by: ['classId'],
        where: {
          schoolId,
          isDeleted: false,
          classId: { in: classIds },
        },
        _count: { _all: true },
      }),
    ]);

    const submittedByHomework = new Map(
      submittedGrouped
        .filter((row) => row.homeworkId)
        .map((row) => [row.homeworkId, row._count._all]),
    );
    const gradedByHomework = new Map(
      gradedGrouped.filter((row) => row.homeworkId).map((row) => [row.homeworkId, row._count._all]),
    );
    const lateByHomework = new Map(
      lateGrouped.filter((row) => row.homeworkId).map((row) => [row.homeworkId, row._count._all]),
    );
    const studentsCountByClass = new Map(
      studentsByClass
        .filter((row) => row.classId)
        .map((row) => [row.classId as string, row._count._all]),
    );

    const todayStart = this.startOfDay(new Date());
    let rows: InternalHomeworkRow[] = homeworkRows.map((row) => {
      const assignedCount = row.classId ? (studentsCountByClass.get(row.classId) ?? 0) : 0;
      const submittedCount = submittedByHomework.get(row.id) ?? 0;
      const gradedCount = gradedByHomework.get(row.id) ?? 0;
      const lateSubmissions = lateByHomework.get(row.id) ?? 0;
      const pendingSubmissionCount = Math.max(assignedCount - submittedCount, 0);
      const pendingGradingCount = Math.max(submittedCount - gradedCount, 0);
      const completionRate = assignedCount === 0 ? 0 : (submittedCount / assignedCount) * 100;
      const gradingRate = submittedCount === 0 ? 0 : (gradedCount / submittedCount) * 100;
      const status =
        this.startOfDay(row.dueDate) >= todayStart
          ? HomeworkOverviewStatusFilter.Active
          : pendingSubmissionCount > 0
            ? HomeworkOverviewStatusFilter.Overdue
            : HomeworkOverviewStatusFilter.Closed;

      return {
        homeworkId: row.id,
        title: row.title,
        titleAr: row.titleAr,
        dueDate: row.dueDate,
        createdAt: row.createdAt,
        classId: row.classId,
        className: row.class?.name || null,
        gradeLevelName: row.class?.gradeLevels?.name || null,
        subjectId: row.subjectId,
        subjectName: row.subject?.name || null,
        subjectNameAr: row.subject?.nameAr || null,
        teacherId: row.teacherId,
        teacherName: row.teacher?.users?.fullName || null,
        assignedCount,
        submittedCount,
        pendingSubmissionCount,
        completionRate: this.toPercent(completionRate),
        gradedCount,
        pendingGradingCount,
        gradingRate: this.toPercent(gradingRate),
        lateSubmissions,
        status,
      };
    });

    if (query.status) {
      rows = rows.filter((row) => row.status === query.status);
    }

    return {
      schoolId,
      dateFrom: range.dateFrom,
      dateTo: range.dateTo,
      filtersApplied: {
        ...query,
        teacherId: effectiveTeacherId || query.teacherId,
        dateFrom: range.dateFrom.toISOString().slice(0, 10),
        dateTo: range.dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? HomeworkOverviewTimeGrain.Day,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      sortBy: query.sortBy ?? HomeworkAssignmentsSortBy.DueDate,
      sortOrder: query.sortOrder ?? HomeworkAssignmentsSortOrder.Desc,
      rows,
    };
  }

  private buildSummary(rows: InternalHomeworkRow[]): HomeworkOverviewSummaryEntity {
    const totalHomework = rows.length;
    const activeHomework = rows.filter(
      (row) => row.status === HomeworkOverviewStatusFilter.Active,
    ).length;
    const overdueHomework = rows.filter(
      (row) => row.status === HomeworkOverviewStatusFilter.Overdue,
    ).length;
    const closedHomework = rows.filter(
      (row) => row.status === HomeworkOverviewStatusFilter.Closed,
    ).length;

    const totalAssigned = rows.reduce((sum, row) => sum + row.assignedCount, 0);
    const totalSubmitted = rows.reduce((sum, row) => sum + row.submittedCount, 0);
    const gradedSubmissions = rows.reduce((sum, row) => sum + row.gradedCount, 0);
    const pendingGrading = rows.reduce((sum, row) => sum + row.pendingGradingCount, 0);
    const lateSubmissions = rows.reduce((sum, row) => sum + row.lateSubmissions, 0);

    const submissionCompletionRate =
      totalAssigned === 0 ? 0 : this.toPercent((totalSubmitted / totalAssigned) * 100);
    const gradingProgressRate =
      totalSubmitted === 0 ? 0 : this.toPercent((gradedSubmissions / totalSubmitted) * 100);
    const lateSubmissionRate =
      totalSubmitted === 0 ? 0 : this.toPercent((lateSubmissions / totalSubmitted) * 100);

    return {
      totalHomework,
      activeHomework,
      overdueHomework,
      closedHomework,
      totalAssigned,
      totalSubmitted,
      submissionCompletionRate,
      gradedSubmissions,
      pendingGrading,
      gradingProgressRate,
      lateSubmissions,
      lateSubmissionRate,
    };
  }

  private buildTrend(
    rows: InternalHomeworkRow[],
    timeGrain: HomeworkOverviewTimeGrain,
  ): HomeworkOverviewTrendPointEntity[] {
    const buckets = new Map<string, InternalHomeworkRow[]>();

    for (const row of rows) {
      const bucketKey = this.getBucketKey(row.dueDate, timeGrain);
      const list = buckets.get(bucketKey) ?? [];
      list.push(row);
      buckets.set(bucketKey, list);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucketRows]) => {
        const totalHomework = bucketRows.length;
        const totalAssigned = bucketRows.reduce((sum, row) => sum + row.assignedCount, 0);
        const totalSubmitted = bucketRows.reduce((sum, row) => sum + row.submittedCount, 0);
        const gradedSubmissions = bucketRows.reduce((sum, row) => sum + row.gradedCount, 0);
        const pendingGrading = bucketRows.reduce((sum, row) => sum + row.pendingGradingCount, 0);
        const lateSubmissions = bucketRows.reduce((sum, row) => sum + row.lateSubmissions, 0);

        return {
          bucketKey,
          label: this.getBucketLabel(bucketKey, timeGrain),
          totalHomework,
          totalAssigned,
          totalSubmitted,
          submissionCompletionRate:
            totalAssigned === 0 ? 0 : this.toPercent((totalSubmitted / totalAssigned) * 100),
          gradedSubmissions,
          pendingGrading,
          gradingProgressRate:
            totalSubmitted === 0 ? 0 : this.toPercent((gradedSubmissions / totalSubmitted) * 100),
          lateSubmissions,
        };
      });
  }

  private buildBreakdown(rows: InternalHomeworkRow[]): HomeworkOverviewBreakdownEntity {
    const byClassMap = new Map<string, InternalHomeworkRow[]>();
    const bySubjectMap = new Map<string, InternalHomeworkRow[]>();

    for (const row of rows) {
      if (row.classId) {
        const list = byClassMap.get(row.classId) ?? [];
        list.push(row);
        byClassMap.set(row.classId, list);
      }
      if (row.subjectId) {
        const list = bySubjectMap.get(row.subjectId) ?? [];
        list.push(row);
        bySubjectMap.set(row.subjectId, list);
      }
    }

    const byClass = Array.from(byClassMap.entries())
      .map(([classId, groupedRows]) => this.toClassBreakdown(classId, groupedRows))
      .sort((a, b) => b.totalHomework - a.totalHomework);

    const bySubject = Array.from(bySubjectMap.entries())
      .map(([subjectId, groupedRows]) => this.toSubjectBreakdown(subjectId, groupedRows))
      .sort((a, b) => b.totalHomework - a.totalHomework);

    return { byClass, bySubject };
  }

  private toClassBreakdown(
    classId: string,
    rows: InternalHomeworkRow[],
  ): HomeworkOverviewClassBreakdownEntity {
    const totalHomework = rows.length;
    const totalAssigned = rows.reduce((sum, row) => sum + row.assignedCount, 0);
    const totalSubmitted = rows.reduce((sum, row) => sum + row.submittedCount, 0);
    const gradedSubmissions = rows.reduce((sum, row) => sum + row.gradedCount, 0);
    const pendingGrading = rows.reduce((sum, row) => sum + row.pendingGradingCount, 0);
    const lateSubmissions = rows.reduce((sum, row) => sum + row.lateSubmissions, 0);

    return {
      classId,
      className: rows[0]?.className || 'Unknown Class',
      gradeLevelName: rows[0]?.gradeLevelName || null,
      totalHomework,
      totalAssigned,
      totalSubmitted,
      submissionCompletionRate:
        totalAssigned === 0 ? 0 : this.toPercent((totalSubmitted / totalAssigned) * 100),
      gradedSubmissions,
      pendingGrading,
      gradingProgressRate:
        totalSubmitted === 0 ? 0 : this.toPercent((gradedSubmissions / totalSubmitted) * 100),
      lateSubmissions,
    };
  }

  private toSubjectBreakdown(
    subjectId: string,
    rows: InternalHomeworkRow[],
  ): HomeworkOverviewSubjectBreakdownEntity {
    const totalHomework = rows.length;
    const totalAssigned = rows.reduce((sum, row) => sum + row.assignedCount, 0);
    const totalSubmitted = rows.reduce((sum, row) => sum + row.submittedCount, 0);
    const gradedSubmissions = rows.reduce((sum, row) => sum + row.gradedCount, 0);
    const pendingGrading = rows.reduce((sum, row) => sum + row.pendingGradingCount, 0);
    const lateSubmissions = rows.reduce((sum, row) => sum + row.lateSubmissions, 0);

    return {
      subjectId,
      subjectName: rows[0]?.subjectName || 'Unknown Subject',
      subjectNameAr: rows[0]?.subjectNameAr || null,
      totalHomework,
      totalAssigned,
      totalSubmitted,
      submissionCompletionRate:
        totalAssigned === 0 ? 0 : this.toPercent((totalSubmitted / totalAssigned) * 100),
      gradedSubmissions,
      pendingGrading,
      gradingProgressRate:
        totalSubmitted === 0 ? 0 : this.toPercent((gradedSubmissions / totalSubmitted) * 100),
      lateSubmissions,
    };
  }

  private async buildGradingBacklogRows(
    context: HomeworkOverviewContext,
  ): Promise<HomeworkGradingBacklogRowEntity[]> {
    const homeworkIds = context.rows.map((row) => row.homeworkId);
    if (homeworkIds.length === 0) {
      return [];
    }

    const oldestUngraded = await this.prisma.homeworkSubmissions.groupBy({
      by: ['homeworkId'],
      where: {
        homeworkId: { in: homeworkIds },
        gradedAt: null,
      },
      _min: { submittedAt: true },
    });
    const oldestByHomework = new Map(
      oldestUngraded
        .filter((row) => row.homeworkId)
        .map((row) => [row.homeworkId, row._min.submittedAt || null]),
    );

    return context.rows
      .filter((row) => row.pendingGradingCount > 0)
      .map((row) => {
        const oldest = oldestByHomework.get(row.homeworkId) || row.dueDate;
        return {
          homeworkId: row.homeworkId,
          title: row.title,
          titleAr: row.titleAr,
          dueDate: row.dueDate.toISOString().slice(0, 10),
          className: row.className,
          subjectName: row.subjectName,
          teacherName: row.teacherName,
          submittedCount: row.submittedCount,
          gradedCount: row.gradedCount,
          pendingGradingCount: row.pendingGradingCount,
          oldestUngradedSubmissionAt: oldest.toISOString().slice(0, 10),
          daysPending: this.diffDays(oldest, new Date()),
        };
      });
  }

  private buildGradingBacklogSummary(
    rows: HomeworkGradingBacklogRowEntity[],
  ): HomeworkGradingBacklogSummaryEntity {
    const totalPendingGradingSubmissions = rows.reduce(
      (sum, row) => sum + row.pendingGradingCount,
      0,
    );
    return {
      totalAssignmentsWithPendingGrading: rows.length,
      totalPendingGradingSubmissions,
      highBacklogAssignments: rows.filter((row) => row.pendingGradingCount >= 10).length,
    };
  }

  private buildAssignmentBacklogSummary(
    rows: HomeworkAssignmentBacklogRowEntity[],
  ): HomeworkAssignmentBacklogSummaryEntity {
    return {
      totalAssignmentsWithBacklog: rows.length,
      totalPendingSubmissions: rows.reduce((sum, row) => sum + row.pendingSubmissionCount, 0),
      lowCompletionAssignments: rows.filter((row) => row.completionRate < 60).length,
    };
  }

  private buildTeacherDrilldownSummary(
    rows: HomeworkTeacherDrilldownRowEntity[],
  ): HomeworkTeacherDrilldownSummaryEntity {
    return {
      totalTeachers: rows.length,
      totalHomework: rows.reduce((sum, row) => sum + row.totalHomework, 0),
      totalPendingSubmissions: rows.reduce((sum, row) => sum + row.pendingSubmissionCount, 0),
      totalPendingGrading: rows.reduce((sum, row) => sum + row.pendingGradingCount, 0),
    };
  }

  private async buildStudentSummaryRows(
    context: HomeworkOverviewContext,
  ): Promise<HomeworkStudentSummaryEntity[]> {
    const homeworkRows = context.rows;
    if (homeworkRows.length === 0) {
      return [];
    }

    const homeworkIds = homeworkRows.map((row) => row.homeworkId);
    const classIds = Array.from(
      new Set(homeworkRows.map((row) => row.classId).filter(Boolean)),
    ) as string[];

    const [students, submissions] = await Promise.all([
      this.prisma.students.findMany({
        where: {
          schoolId: context.schoolId,
          isDeleted: false,
          classId: { in: classIds },
        },
        select: {
          id: true,
          studentCode: true,
          classId: true,
          users: {
            select: {
              fullName: true,
              nameAr: true,
            },
          },
          classes: {
            select: {
              name: true,
            },
          },
        },
      }),
      this.prisma.homeworkSubmissions.findMany({
        where: {
          homeworkId: { in: homeworkIds },
        },
        select: {
          studentId: true,
          homeworkId: true,
          isLate: true,
          marksObtained: true,
        },
      }),
    ]);

    const assignmentsByClass = new Map<string, number>();
    for (const row of homeworkRows) {
      if (!row.classId) continue;
      assignmentsByClass.set(row.classId, (assignmentsByClass.get(row.classId) ?? 0) + 1);
    }

    const submissionByStudent = new Map<
      string,
      { submitted: number; graded: number; late: number; byHomework: Set<string> }
    >();
    for (const submission of submissions) {
      const existing = submissionByStudent.get(submission.studentId) ?? {
        submitted: 0,
        graded: 0,
        late: 0,
        byHomework: new Set<string>(),
      };
      if (!existing.byHomework.has(submission.homeworkId)) {
        existing.submitted += 1;
        existing.byHomework.add(submission.homeworkId);
      }
      if (submission.marksObtained !== null) {
        existing.graded += 1;
      }
      if (submission.isLate) {
        existing.late += 1;
      }
      submissionByStudent.set(submission.studentId, existing);
    }

    return students.map((student) => {
      const assignedCount = student.classId ? (assignmentsByClass.get(student.classId) ?? 0) : 0;
      const aggregates = submissionByStudent.get(student.id);
      const submittedCount = aggregates?.submitted ?? 0;
      const gradedCount = aggregates?.graded ?? 0;
      const lateSubmissions = aggregates?.late ?? 0;
      const missingCount = Math.max(assignedCount - submittedCount, 0);
      const pendingGradingCount = Math.max(submittedCount - gradedCount, 0);
      const completionRate =
        assignedCount === 0 ? 0 : this.toPercent((submittedCount / assignedCount) * 100);

      return {
        studentId: student.id,
        studentCode: student.studentCode,
        studentName: student.users?.fullName || student.users?.nameAr || student.id,
        studentNameAr: student.users?.nameAr || null,
        className: student.classes?.name || null,
        assignedCount,
        submittedCount,
        missingCount,
        completionRate,
        gradedCount,
        pendingGradingCount,
        lateSubmissions,
        riskLevel: this.resolveStudentRiskLevel(completionRate, missingCount, lateSubmissions),
      };
    });
  }

  private async buildStudentDetailRows(
    context: HomeworkOverviewContext,
    studentId: string,
  ): Promise<HomeworkStudentDetailAssignmentEntity[]> {
    const homeworkRows = context.rows;
    if (homeworkRows.length === 0) {
      return [];
    }

    const homeworkIds = homeworkRows.map((row) => row.homeworkId);
    const submissions = await this.prisma.homeworkSubmissions.findMany({
      where: {
        studentId,
        homeworkId: { in: homeworkIds },
      },
      select: {
        homeworkId: true,
        submittedAt: true,
        gradedAt: true,
        isLate: true,
        marksObtained: true,
      },
    });
    const submissionByHomework = new Map(submissions.map((row) => [row.homeworkId, row]));

    return homeworkRows.map((row) => {
      const submission = submissionByHomework.get(row.homeworkId);
      const submissionStatus: HomeworkStudentDetailAssignmentEntity['submissionStatus'] = submission
        ? submission.marksObtained !== null
          ? 'graded'
          : submission.isLate
            ? 'late'
            : 'submitted'
        : 'missing';

      return {
        homeworkId: row.homeworkId,
        title: row.title,
        dueDate: row.dueDate.toISOString().slice(0, 10),
        subjectName: row.subjectName,
        teacherName: row.teacherName,
        submissionStatus,
        submittedAt: submission?.submittedAt?.toISOString().slice(0, 10) ?? null,
        gradedAt: submission?.gradedAt?.toISOString().slice(0, 10) ?? null,
      };
    });
  }

  private sortGradingBacklogRows(
    rows: HomeworkGradingBacklogRowEntity[],
    sortBy: HomeworkAssignmentsSortBy,
    sortOrder: HomeworkAssignmentsSortOrder,
  ): HomeworkGradingBacklogRowEntity[] {
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case HomeworkAssignmentsSortBy.PendingGradingCount:
          return (left.pendingGradingCount - right.pendingGradingCount) * direction;
        case HomeworkAssignmentsSortBy.DueDate:
          return (new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime()) * direction;
        default:
          return (left.daysPending - right.daysPending) * direction;
      }
    });
  }

  private sortAssignmentBacklogRows(
    rows: HomeworkAssignmentBacklogRowEntity[],
    sortBy: HomeworkAssignmentsSortBy,
    sortOrder: HomeworkAssignmentsSortOrder,
  ): HomeworkAssignmentBacklogRowEntity[] {
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case HomeworkAssignmentsSortBy.PendingSubmissionCount:
          return (left.pendingSubmissionCount - right.pendingSubmissionCount) * direction;
        case HomeworkAssignmentsSortBy.CompletionRate:
          return (left.completionRate - right.completionRate) * direction;
        case HomeworkAssignmentsSortBy.LateSubmissions:
          return (left.lateSubmissions - right.lateSubmissions) * direction;
        case HomeworkAssignmentsSortBy.DueDate:
        default:
          return (new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime()) * direction;
      }
    });
  }

  private sortStudentSummaryRows(
    rows: HomeworkStudentSummaryEntity[],
    sortBy: HomeworkAssignmentsSortBy,
    sortOrder: HomeworkAssignmentsSortOrder,
  ): HomeworkStudentSummaryEntity[] {
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case HomeworkAssignmentsSortBy.CompletionRate:
          return (left.completionRate - right.completionRate) * direction;
        case HomeworkAssignmentsSortBy.PendingSubmissionCount:
          return (left.missingCount - right.missingCount) * direction;
        case HomeworkAssignmentsSortBy.PendingGradingCount:
          return (left.pendingGradingCount - right.pendingGradingCount) * direction;
        case HomeworkAssignmentsSortBy.LateSubmissions:
          return (left.lateSubmissions - right.lateSubmissions) * direction;
        default:
          return left.studentName.localeCompare(right.studentName) * direction;
      }
    });
  }

  private sortStudentDetailRows(
    rows: HomeworkStudentDetailAssignmentEntity[],
    sortBy: HomeworkAssignmentsSortBy,
    sortOrder: HomeworkAssignmentsSortOrder,
  ): HomeworkStudentDetailAssignmentEntity[] {
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case HomeworkAssignmentsSortBy.Title:
          return left.title.localeCompare(right.title) * direction;
        case HomeworkAssignmentsSortBy.DueDate:
        default:
          return (new Date(left.dueDate).getTime() - new Date(right.dueDate).getTime()) * direction;
      }
    });
  }

  private sortRiskRows(
    rows: HomeworkRiskFollowUpRowEntity[],
    sortOrder: HomeworkAssignmentsSortOrder,
  ): HomeworkRiskFollowUpRowEntity[] {
    const riskWeight = { high: 3, medium: 2, low: 1 };
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      const riskDiff = (riskWeight[left.riskLevel] - riskWeight[right.riskLevel]) * direction;
      if (riskDiff !== 0) return -riskDiff;
      return (left.missingCount - right.missingCount) * direction;
    });
  }

  private resolveStudentRiskLevel(
    completionRate: number,
    missingCount: number,
    lateSubmissions: number,
  ): 'high' | 'medium' | 'low' {
    if (completionRate < 60 || missingCount >= 4 || lateSubmissions >= 4) {
      return 'high';
    }
    if (completionRate < 80 || missingCount >= 2 || lateSubmissions >= 2) {
      return 'medium';
    }
    return 'low';
  }

  private paginateRows<T>(rows: T[], page: number, limit: number): T[] {
    const start = (page - 1) * limit;
    return rows.slice(start, start + limit);
  }

  private buildPagination(total: number, page: number, limit: number) {
    return {
      page,
      limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / limit),
    };
  }

  private diffDays(from: Date, to: Date): number {
    return Math.max(0, Math.floor((to.getTime() - from.getTime()) / 86_400_000));
  }

  private sortRows(
    rows: InternalHomeworkRow[],
    sortBy: HomeworkAssignmentsSortBy,
    sortOrder: HomeworkAssignmentsSortOrder,
  ): InternalHomeworkRow[] {
    const direction = sortOrder === HomeworkAssignmentsSortOrder.Asc ? 1 : -1;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case HomeworkAssignmentsSortBy.Title:
          return left.title.localeCompare(right.title) * direction;
        case HomeworkAssignmentsSortBy.CreatedAt:
          return (left.createdAt.getTime() - right.createdAt.getTime()) * direction;
        case HomeworkAssignmentsSortBy.CompletionRate:
          return (left.completionRate - right.completionRate) * direction;
        case HomeworkAssignmentsSortBy.GradingRate:
          return (left.gradingRate - right.gradingRate) * direction;
        case HomeworkAssignmentsSortBy.SubmittedCount:
          return (left.submittedCount - right.submittedCount) * direction;
        case HomeworkAssignmentsSortBy.PendingSubmissionCount:
          return (left.pendingSubmissionCount - right.pendingSubmissionCount) * direction;
        case HomeworkAssignmentsSortBy.PendingGradingCount:
          return (left.pendingGradingCount - right.pendingGradingCount) * direction;
        case HomeworkAssignmentsSortBy.LateSubmissions:
          return (left.lateSubmissions - right.lateSubmissions) * direction;
        case HomeworkAssignmentsSortBy.DueDate:
        default:
          return (left.dueDate.getTime() - right.dueDate.getTime()) * direction;
      }
    });
  }

  private toAssignmentRowEntity(row: InternalHomeworkRow): HomeworkOverviewAssignmentRowEntity {
    return {
      homeworkId: row.homeworkId,
      title: row.title,
      titleAr: row.titleAr,
      dueDate: row.dueDate.toISOString().slice(0, 10),
      createdAt: row.createdAt.toISOString().slice(0, 10),
      status: row.status,
      classId: row.classId,
      className: row.className,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      teacherId: row.teacherId,
      teacherName: row.teacherName,
      assignedCount: row.assignedCount,
      submittedCount: row.submittedCount,
      pendingSubmissionCount: row.pendingSubmissionCount,
      completionRate: row.completionRate,
      gradedCount: row.gradedCount,
      pendingGradingCount: row.pendingGradingCount,
      gradingRate: row.gradingRate,
      lateSubmissions: row.lateSubmissions,
    };
  }

  private buildMetadata(
    context: HomeworkOverviewContext,
    reportKey: string,
  ): HomeworkReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private buildAlerts(summary: HomeworkOverviewSummaryEntity): HomeworkReportAlertEntity[] {
    const alerts: HomeworkReportAlertEntity[] = [];

    if (summary.totalHomework === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No homework assignments matched the selected reporting filters.',
      });
      return alerts;
    }

    if (summary.submissionCompletionRate < 60) {
      alerts.push({
        level: summary.submissionCompletionRate < 40 ? 'critical' : 'warning',
        code: 'LOW_SUBMISSION_COMPLETION',
        message: `Submission completion rate is ${summary.submissionCompletionRate.toFixed(1)}%.`,
      });
    }

    if (summary.gradingProgressRate < 70 && summary.pendingGrading > 0) {
      alerts.push({
        level: summary.gradingProgressRate < 50 ? 'critical' : 'warning',
        code: 'GRADING_BACKLOG',
        message: `${summary.pendingGrading} submissions are still pending grading.`,
      });
    }

    if (summary.lateSubmissionRate > 20) {
      alerts.push({
        level: summary.lateSubmissionRate > 40 ? 'critical' : 'warning',
        code: 'HIGH_LATE_SUBMISSIONS',
        message: `Late submissions represent ${summary.lateSubmissionRate.toFixed(1)}% of submitted work.`,
      });
    }

    return alerts;
  }

  private resolveSchoolScope(
    requestedSchoolId: string | undefined,
    user: any,
    currentSchoolId?: string,
  ): string {
    const effectiveSchoolId = requestedSchoolId || currentSchoolId || user?.schoolId;
    if (!effectiveSchoolId) {
      throw new BadRequestException('School scope is required for homework reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private async resolveTeacherScope(
    requestedTeacherId: string | undefined,
    user: any,
    schoolId: string,
  ): Promise<string | undefined> {
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isTeacher = roles.includes('Teacher');

    if (!isTeacher) {
      return requestedTeacherId;
    }

    const userId = user?.id || user?.sub;
    if (!userId) {
      throw new ForbiddenException('Teacher context is invalid');
    }

    const teacher = await this.prisma.teachers.findFirst({
      where: {
        userId,
        schoolId,
        isDeleted: false,
      },
      select: { id: true },
    });

    if (!teacher) {
      throw new ForbiddenException('Teacher does not have access in the selected school scope');
    }

    if (requestedTeacherId && requestedTeacherId !== teacher.id) {
      throw new ForbiddenException('Teacher can only access their own homework-report scope');
    }

    return teacher.id;
  }

  private async resolveDateRange(
    query: QueryHomeworkOverviewDto,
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
        `Date range cannot exceed ${maxRangeDays} days for homework overview reports`,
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

    if (!query.termId) {
      return { dateFrom, dateTo };
    }

    const term = await this.prisma.academicTerms.findFirst({
      where: {
        id: query.termId,
        schoolId,
        isDeleted: false,
        ...(query.academicYearId ? { academicYearId: query.academicYearId } : {}),
      },
      select: { startDate: true, endDate: true },
    });

    if (!term) {
      throw new BadRequestException('Academic term not found for the selected school scope');
    }

    const effectiveFrom = dateFrom > term.startDate ? dateFrom : this.startOfDay(term.startDate);
    const effectiveTo = dateTo < term.endDate ? dateTo : this.endOfDay(term.endDate);

    return {
      dateFrom: effectiveFrom,
      dateTo: effectiveTo,
    };
  }

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }

  private getBucketKey(date: Date, grain: HomeworkOverviewTimeGrain): string {
    const current = new Date(date);
    if (grain === HomeworkOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === HomeworkOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: HomeworkOverviewTimeGrain): string {
    if (grain === HomeworkOverviewTimeGrain.Month) {
      return bucketKey;
    }
    if (grain === HomeworkOverviewTimeGrain.Week) {
      return `Week of ${bucketKey}`;
    }
    return bucketKey;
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
