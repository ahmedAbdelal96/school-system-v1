import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { ExamType, Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  ExamPerformanceSortBy,
  ExamPerformanceSortOrder,
  QueryExamPerformanceSummaryDto,
  ExamOverviewStatusFilter,
  ExamOverviewTimeGrain,
  QueryStudentExamReportDto,
  StudentExamHistorySortBy,
  StudentExamHistorySortOrder,
  QuerySchoolExamOverviewDto,
} from './dto';
import {
  ClassExamPerformanceRowEntity,
  ClassExamPerformanceSummaryResponseEntity,
  ExamPerformanceSummaryEntity,
  ExamPerformanceTypeBreakdownEntity,
  SubjectExamPerformanceRowEntity,
  SubjectExamPerformanceSummaryResponseEntity,
  ClassExamBreakdownEntity,
  ExamReportAlertEntity,
  ExamReportMetadataEntity,
  ExamStatusBreakdownEntity,
  ExamTypeBreakdownEntity,
  SchoolExamOverviewBreakdownEntity,
  SchoolExamOverviewBreakdownResponseEntity,
  SchoolExamOverviewResponseEntity,
  SchoolExamOverviewSummaryEntity,
  SchoolExamOverviewTrendPointEntity,
  SchoolExamOverviewTrendResponseEntity,
  SubjectExamBreakdownEntity,
  StudentExamHistoryResponseEntity,
  StudentExamHistoryRowEntity,
  StudentExamSummaryEntity,
  StudentExamSummaryResponseEntity,
  StudentExamTrendPointEntity,
  StudentExamTrendResponseEntity,
} from './entities';

type ExamRecord = {
  id: string;
  type: ExamType;
  examDate: Date;
  room: string | null;
  subject: { id: string; name: string; nameAr: string | null } | null;
  class: {
    id: string;
    name: string;
    nameAr: string | null;
    gradeLevels: { id: string; name: string; nameAr: string | null } | null;
  } | null;
  school: { id: string; name: string } | null;
  resultCount: number;
  status: ExamOverviewStatusFilter;
};

type ReportContext = {
  schoolId: string;
  schoolName: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: ExamOverviewTimeGrain;
  threshold: number;
  exams: ExamRecord[];
};

type ExamGradeRecord = {
  examId: string;
  score: number;
};

type ExamPerformanceRecord = {
  id: string;
  type: ExamType;
  examDate: Date;
  passingMarks: number;
  class: {
    id: string;
    name: string;
    gradeLevelName: string | null;
  } | null;
  subject: {
    id: string;
    name: string;
    nameAr: string | null;
  } | null;
  status: ExamOverviewStatusFilter;
};

type PerformanceContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  threshold: number;
  sortBy: ExamPerformanceSortBy;
  sortOrder: ExamPerformanceSortOrder;
  page: number;
  limit: number;
  exams: ExamPerformanceRecord[];
  gradesByExam: Map<string, ExamGradeRecord[]>;
};

type StudentScope = {
  id: string;
  schoolId: string;
  classId: string | null;
  className: string | null;
  fullName: string;
  studentCode: string;
  nameAr: string | null;
};

type StudentExamRecord = {
  id: string;
  name: string;
  nameAr: string | null;
  type: ExamType;
  examDate: Date;
  passingMarks: number;
  subjectId: string | null;
  subjectName: string | null;
  classId: string | null;
  className: string | null;
  status: ExamOverviewStatusFilter;
  grade: ExamGradeRecord | null;
};

type StudentReportContext = {
  schoolId: string;
  threshold: number;
  timeGrain: ExamOverviewTimeGrain;
  page: number;
  limit: number;
  sortBy: StudentExamHistorySortBy;
  sortOrder: StudentExamHistorySortOrder;
  filtersApplied: Record<string, unknown>;
  student: StudentScope;
  rows: StudentExamRecord[];
};

@Injectable()
export class ExamsReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(ExamsReportsService.name);
  }

  async getOverviewSummary(
    query: QuerySchoolExamOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SchoolExamOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, query),
      summary,
      alerts: this.buildAlerts(summary, context.threshold),
    };
  }

  async getOverviewTrend(
    query: QuerySchoolExamOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SchoolExamOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, query),
      summary,
      trend: this.buildTrend(context),
      alerts: this.buildAlerts(summary, context.threshold),
    };
  }

  async getOverviewBreakdown(
    query: QuerySchoolExamOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SchoolExamOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, query),
      summary,
      breakdown: this.buildBreakdown(context),
      alerts: this.buildAlerts(summary, context.threshold),
    };
  }

  async getClassPerformanceSummary(
    query: QueryExamPerformanceSummaryDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<ClassExamPerformanceSummaryResponseEntity> {
    const context = await this.buildPerformanceContext(query, user, currentSchoolId);
    const allRows = this.buildClassPerformanceRows(context);
    const { rows, total, totalPages } = this.paginateRows(allRows, query);
    const summary = this.buildPerformanceSummary(context.exams, context.gradesByExam);

    return {
      metadata: {
        reportKey: 'class-exam-performance-summary',
        generatedAt: new Date(),
        scope: 'school',
        timeGrain: ExamOverviewTimeGrain.Day,
        filtersApplied: context.filtersApplied,
      },
      summary,
      rows,
      byStatus: this.buildPerformanceStatusBreakdown(context.exams),
      byType: this.buildPerformanceTypeBreakdown(context.exams),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages,
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildPerformanceAlerts(summary, context.threshold),
    };
  }

  async getSubjectPerformanceSummary(
    query: QueryExamPerformanceSummaryDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SubjectExamPerformanceSummaryResponseEntity> {
    const context = await this.buildPerformanceContext(query, user, currentSchoolId);
    const allRows = this.buildSubjectPerformanceRows(context);
    const { rows, total, totalPages } = this.paginateRows(allRows, query);
    const summary = this.buildPerformanceSummary(context.exams, context.gradesByExam);

    return {
      metadata: {
        reportKey: 'subject-exam-performance-summary',
        generatedAt: new Date(),
        scope: 'school',
        timeGrain: ExamOverviewTimeGrain.Day,
        filtersApplied: context.filtersApplied,
      },
      summary,
      rows,
      byStatus: this.buildPerformanceStatusBreakdown(context.exams),
      byType: this.buildPerformanceTypeBreakdown(context.exams),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages,
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildPerformanceAlerts(summary, context.threshold),
    };
  }

  async getStudentExamSummary(
    studentId: string,
    query: QueryStudentExamReportDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<StudentExamSummaryResponseEntity> {
    const context = await this.buildStudentReportContext(studentId, query, user, currentSchoolId);
    const summary = this.buildStudentExamSummary(context);
    return {
      metadata: this.buildStudentExamMetadata(context),
      summary,
      alerts: this.buildStudentExamAlerts(summary, context.threshold),
    };
  }

  async getStudentExamTrend(
    studentId: string,
    query: QueryStudentExamReportDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<StudentExamTrendResponseEntity> {
    const context = await this.buildStudentReportContext(studentId, query, user, currentSchoolId);
    const summary = this.buildStudentExamSummary(context);
    return {
      metadata: this.buildStudentExamMetadata(context),
      summary,
      trend: this.buildStudentExamTrend(context),
      alerts: this.buildStudentExamAlerts(summary, context.threshold),
    };
  }

  async getStudentExamHistory(
    studentId: string,
    query: QueryStudentExamReportDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<StudentExamHistoryResponseEntity> {
    const context = await this.buildStudentReportContext(studentId, query, user, currentSchoolId);
    const summary = this.buildStudentExamSummary(context);
    const rows = this.sortStudentExamRows(
      context.rows.map((row) => this.mapStudentExamHistoryRow(row)),
      context.sortBy,
      context.sortOrder,
    );
    const start = (context.page - 1) * context.limit;
    const total = rows.length;

    return {
      metadata: this.buildStudentExamMetadata(context),
      summary,
      rows: rows.slice(start, start + context.limit),
      pagination: {
        page: context.page,
        limit: context.limit,
        total,
        totalPages: total === 0 ? 0 : Math.ceil(total / context.limit),
        sortBy: context.sortBy,
        sortOrder: context.sortOrder,
      },
      alerts: this.buildStudentExamAlerts(summary, context.threshold),
    };
  }

  private async buildStudentReportContext(
    studentId: string,
    query: QueryStudentExamReportDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<StudentReportContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const student = await this.getStudentScope(studentId, schoolId);
    await this.assertStudentExamReportAccess(student, schoolId, user, query);
    const historicalPlacement = await this.resolveStudentPlacement(
      student,
      schoolId,
      query.academicYearId,
    );
    const reportStudent = {
      ...student,
      classId: historicalPlacement.classId,
      className: historicalPlacement.className,
    };

    const threshold = query.threshold ?? 80;
    const range = await this.resolveDateRange(query, schoolId);
    if (!reportStudent.classId) {
      return {
        schoolId,
        threshold,
        timeGrain: query.timeGrain ?? ExamOverviewTimeGrain.Day,
        page: query.page ?? 1,
        limit: query.limit ?? 20,
        sortBy: query.sortBy ?? StudentExamHistorySortBy.ExamDate,
        sortOrder: query.sortOrder ?? StudentExamHistorySortOrder.Desc,
        filtersApplied: {
          ...query,
          studentId,
          dateFrom: range.dateFrom.toISOString().slice(0, 10),
          dateTo: range.dateTo.toISOString().slice(0, 10),
        },
        student: reportStudent,
        rows: [],
      };
    }

    const where: Prisma.ExamsWhereInput = {
      schoolId,
      classId: reportStudent.classId,
      examDate: {
        gte: range.dateFrom,
        lte: range.dateTo,
      },
    };

    if (query.academicYearId) where.academicYearId = query.academicYearId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (query.examType) where.type = query.examType;

    const examRows = await this.prisma.exams.findMany({
      where,
      select: {
        id: true,
        name: true,
        nameAr: true,
        type: true,
        examDate: true,
        passingMarks: true,
        subjectId: true,
        classId: true,
        subject: { select: { name: true } },
        class: { select: { name: true } },
      },
      orderBy: { examDate: 'desc' },
    });

    const grades = await this.prisma.grades.findMany({
      where: {
        studentId: student.id,
        examId: { in: examRows.map((exam) => exam.id) },
        isDeleted: false,
      },
      select: {
        examId: true,
        score: true,
        maxScore: true,
      },
    });
    const gradesByExam = new Map<string, ExamGradeRecord>();
    for (const grade of grades) {
      if (!grade.examId || grade.score === null) continue;
      gradesByExam.set(grade.examId, {
        examId: grade.examId,
        score: Number(grade.score),
      });
    }

    const todayStart = this.startOfDay(new Date());
    let rows: StudentExamRecord[] = examRows.map((exam) => {
      const examDay = this.startOfDay(exam.examDate);
      const status =
        examDay >= todayStart
          ? ExamOverviewStatusFilter.Upcoming
          : ExamOverviewStatusFilter.Completed;
      return {
        id: exam.id,
        name: exam.name,
        nameAr: exam.nameAr,
        type: exam.type,
        examDate: exam.examDate,
        passingMarks: Number(exam.passingMarks),
        subjectId: exam.subjectId,
        subjectName: exam.subject?.name || null,
        classId: exam.classId,
        className: exam.class?.name || null,
        status,
        grade: gradesByExam.get(exam.id) ?? null,
      };
    });

    if (query.status) {
      rows = rows.filter((row) => row.status === query.status);
    }

    return {
      schoolId,
      threshold,
      timeGrain: query.timeGrain ?? ExamOverviewTimeGrain.Day,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      sortBy: query.sortBy ?? StudentExamHistorySortBy.ExamDate,
      sortOrder: query.sortOrder ?? StudentExamHistorySortOrder.Desc,
      filtersApplied: {
        ...query,
        studentId,
        dateFrom: range.dateFrom.toISOString().slice(0, 10),
        dateTo: range.dateTo.toISOString().slice(0, 10),
      },
      student: reportStudent,
      rows,
    };
  }

  private async getStudentScope(studentId: string, schoolId: string): Promise<StudentScope> {
    const student = await this.prisma.students.findFirst({
      where: {
        id: studentId,
        schoolId,
        isDeleted: false,
      },
      select: {
        id: true,
        schoolId: true,
        studentCode: true,
        classId: true,
        classes: {
          select: {
            name: true,
          },
        },
        users: {
          select: {
            fullName: true,
            nameAr: true,
          },
        },
      },
    });

    if (!student) {
      throw new BadRequestException('Student was not found in the selected school scope');
    }

    return {
      id: student.id,
      schoolId: student.schoolId,
      classId: student.classId ?? null,
      className: student.classes?.name ?? null,
      fullName: student.users?.fullName?.trim() || student.id,
      studentCode: student.studentCode,
      nameAr: student.users?.nameAr ?? null,
    };
  }

  private async resolveStudentPlacement(
    student: StudentScope,
    schoolId: string,
    academicYearId?: string,
  ): Promise<{ classId: string | null; className: string | null }> {
    if (!academicYearId) {
      return { classId: student.classId, className: student.className };
    }

    const enrollment = await this.prisma.studentAcademicYears.findFirst({
      where: { studentId: student.id, schoolId, academicYearId },
      select: { classId: true },
    });
    if (!enrollment?.classId) {
      return { classId: null, className: null };
    }
    const classRow = await this.prisma.classes.findFirst({
      where: { id: enrollment.classId, schoolId, isDeleted: false },
      select: { id: true, name: true },
    });
    return { classId: classRow?.id ?? null, className: classRow?.name ?? null };
  }

  private async assertStudentExamReportAccess(
    student: StudentScope,
    schoolId: string,
    user: any,
    query: QueryStudentExamReportDto,
  ): Promise<void> {
    const roles: string[] = Array.isArray(user?.roles) ? user.roles : [];
    const teacherRole = roles.includes('Teacher');
    const elevatedRole =
      roles.includes('Superadmin') || roles.includes('ITSupport') || roles.includes('Admin');

    if (elevatedRole) return;
    if (!teacherRole) {
      throw new ForbiddenException(
        'Only Admin/Superadmin/ITSupport/Teacher can access student exam reports',
      );
    }

    const teacherId = user?.id || user?.sub;
    if (!teacherId) {
      throw new ForbiddenException('Teacher context is invalid');
    }

    const assignments = await this.prisma.classSubjects.findMany({
      where: {
        schoolId,
        teacherId,
        ...(query.subjectId ? { subjectId: query.subjectId } : {}),
      },
      select: {
        classId: true,
        subjectId: true,
      },
    });

    if (assignments.length === 0) {
      throw new ForbiddenException('Teacher does not have exam-report access in this school scope');
    }

    const placement = await this.resolveStudentPlacement(student, schoolId, query.academicYearId);
    const classIds = new Set(assignments.map((item) => item.classId));
    if (!placement.classId || !classIds.has(placement.classId)) {
      throw new ForbiddenException('Teacher does not have access to this student exam scope');
    }
  }

  private buildStudentExamSummary(context: StudentReportContext): StudentExamSummaryEntity {
    const totalExams = context.rows.length;
    const completedRows = context.rows.filter(
      (row) => row.status === ExamOverviewStatusFilter.Completed,
    );
    const completedExams = completedRows.length;
    const upcomingExams = totalExams - completedExams;
    const rowsWithResults = context.rows.filter((row) => row.grade !== null);
    const totalResults = rowsWithResults.length;
    const passedCount = rowsWithResults.filter(
      (row) => row.grade && row.grade.score >= row.passingMarks,
    ).length;
    const failedCount = totalResults - passedCount;
    const totalScore = rowsWithResults.reduce(
      (sum, row) => sum + (row.grade ? row.grade.score : 0),
      0,
    );
    const passRate = totalResults === 0 ? 0 : (passedCount / totalResults) * 100;
    const averageScore = totalResults === 0 ? 0 : totalScore / totalResults;
    const resultCompletenessRate =
      completedExams === 0 ? 0 : (rowsWithResults.length / completedExams) * 100;

    return {
      studentId: context.student.id,
      studentName: context.student.fullName,
      studentCode: context.student.studentCode,
      studentNameAr: context.student.nameAr,
      classId: context.student.classId,
      className: context.student.className,
      totalExams,
      completedExams,
      upcomingExams,
      totalResults,
      passedCount,
      failedCount,
      passRate: this.toPercent(passRate),
      averageScore: this.toPercent(averageScore),
      resultCompletenessRate: this.toPercent(resultCompletenessRate),
    };
  }

  private buildStudentExamTrend(context: StudentReportContext): StudentExamTrendPointEntity[] {
    const grouped = new Map<string, StudentExamRecord[]>();
    for (const row of context.rows) {
      const bucketKey = this.getBucketKey(row.examDate, context.timeGrain);
      const list = grouped.get(bucketKey) ?? [];
      list.push(row);
      grouped.set(bucketKey, list);
    }

    return Array.from(grouped.entries())
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([bucketKey, rows]) => {
        const upcomingExams = rows.filter(
          (row) => row.status === ExamOverviewStatusFilter.Upcoming,
        ).length;
        const completedExams = rows.length - upcomingExams;
        const rowsWithResults = rows.filter((row) => row.grade !== null);
        const totalResults = rowsWithResults.length;
        const passedCount = rowsWithResults.filter(
          (row) => row.grade && row.grade.score >= row.passingMarks,
        ).length;
        const failedCount = totalResults - passedCount;
        const passRate = totalResults === 0 ? 0 : (passedCount / totalResults) * 100;
        const averageScore =
          totalResults === 0
            ? 0
            : rowsWithResults.reduce((sum, row) => sum + (row.grade ? row.grade.score : 0), 0) /
              totalResults;

        return {
          bucketKey,
          label: this.getBucketLabel(bucketKey, context.timeGrain),
          totalExams: rows.length,
          upcomingExams,
          completedExams,
          totalResults,
          passedCount,
          failedCount,
          passRate: this.toPercent(passRate),
          averageScore: this.toPercent(averageScore),
        };
      });
  }

  private mapStudentExamHistoryRow(row: StudentExamRecord): StudentExamHistoryRowEntity {
    const score = row.grade?.score ?? null;
    const isPass = score === null ? null : score >= row.passingMarks;
    return {
      examId: row.id,
      examName: row.name,
      examNameAr: row.nameAr,
      examDate: row.examDate.toISOString().slice(0, 10),
      examType: row.type,
      status: row.status,
      subjectId: row.subjectId,
      subjectName: row.subjectName,
      classId: row.classId,
      className: row.className,
      score,
      maxScore: null,
      passingMarks: row.passingMarks,
      hasResult: score !== null,
      isPass,
    };
  }

  private sortStudentExamRows(
    rows: StudentExamHistoryRowEntity[],
    sortBy: StudentExamHistorySortBy,
    sortOrder: StudentExamHistorySortOrder,
  ): StudentExamHistoryRowEntity[] {
    const direction = sortOrder === StudentExamHistorySortOrder.Asc ? 1 : -1;
    const safeNumber = (value: number | null | undefined) =>
      value === null || value === undefined ? -1 : value;
    return [...rows].sort((left, right) => {
      switch (sortBy) {
        case StudentExamHistorySortBy.Score:
          return (safeNumber(left.score) - safeNumber(right.score)) * direction;
        case StudentExamHistorySortBy.Status:
          return left.status.localeCompare(right.status) * direction;
        case StudentExamHistorySortBy.ExamType:
          return left.examType.localeCompare(right.examType) * direction;
        case StudentExamHistorySortBy.ExamDate:
        default:
          return (
            (new Date(left.examDate).getTime() - new Date(right.examDate).getTime()) * direction
          );
      }
    });
  }

  private buildStudentExamMetadata(context: StudentReportContext): ExamReportMetadataEntity {
    return {
      reportKey: 'student-exam-report',
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private buildStudentExamAlerts(
    summary: StudentExamSummaryEntity,
    threshold: number,
  ): ExamReportAlertEntity[] {
    const alerts: ExamReportAlertEntity[] = [];
    if (summary.totalExams === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No student exams matched the selected reporting window and filters.',
      });
      return alerts;
    }

    if (summary.passRate < threshold) {
      alerts.push({
        level: summary.passRate < Math.max(50, threshold - 20) ? 'critical' : 'warning',
        code: 'PASS_RATE_BELOW_THRESHOLD',
        message: `Student pass rate is ${summary.passRate.toFixed(1)}%, below the configured threshold of ${threshold}%.`,
      });
    }

    if (summary.resultCompletenessRate < 100) {
      alerts.push({
        level: summary.resultCompletenessRate < 50 ? 'critical' : 'warning',
        code: 'RESULT_COMPLETENESS_PENDING',
        message: `Result completeness is ${summary.resultCompletenessRate.toFixed(1)}%; some completed exams still have no recorded scores.`,
      });
    }

    return alerts;
  }

  private async buildPerformanceContext(
    query: QueryExamPerformanceSummaryDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<PerformanceContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const threshold = query.threshold ?? 80;
    const range = await this.resolveDateRange(query, schoolId);

    const where: Prisma.ExamsWhereInput = {
      schoolId,
      examDate: {
        gte: range.dateFrom,
        lte: range.dateTo,
      },
    };

    if (query.academicYearId) where.academicYearId = query.academicYearId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (query.classId) where.classId = query.classId;
    if (query.examType) where.type = query.examType;
    if (query.gradeLevelId) {
      where.class = {
        gradeLevelId: query.gradeLevelId,
      };
    }

    const examRows = await this.prisma.exams.findMany({
      where,
      select: {
        id: true,
        type: true,
        examDate: true,
        passingMarks: true,
        class: {
          select: {
            id: true,
            name: true,
            gradeLevels: {
              select: { name: true },
            },
          },
        },
        subject: {
          select: {
            id: true,
            name: true,
            nameAr: true,
          },
        },
      },
      orderBy: { examDate: 'asc' },
    });

    const todayStart = this.startOfDay(new Date());
    let exams: ExamPerformanceRecord[] = examRows.map((exam) => ({
      id: exam.id,
      type: exam.type,
      examDate: exam.examDate,
      passingMarks: Number(exam.passingMarks),
      class: exam.class
        ? {
            id: exam.class.id,
            name: exam.class.name,
            gradeLevelName: exam.class.gradeLevels?.name || null,
          }
        : null,
      subject: exam.subject
        ? {
            id: exam.subject.id,
            name: exam.subject.name,
            nameAr: exam.subject.nameAr,
          }
        : null,
      status:
        this.startOfDay(exam.examDate) >= todayStart
          ? ExamOverviewStatusFilter.Upcoming
          : ExamOverviewStatusFilter.Completed,
    }));

    if (query.status) {
      exams = exams.filter((exam) => exam.status === query.status);
    }

    const gradesByExam = await this.loadPerformanceGradesByExam(exams.map((exam) => exam.id));

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: range.dateFrom.toISOString().slice(0, 10),
        dateTo: range.dateTo.toISOString().slice(0, 10),
      },
      threshold,
      sortBy: query.sortBy ?? ExamPerformanceSortBy.PassRate,
      sortOrder: query.sortOrder ?? ExamPerformanceSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      exams,
      gradesByExam,
    };
  }

  private async loadPerformanceGradesByExam(
    examIds: string[],
  ): Promise<Map<string, ExamGradeRecord[]>> {
    if (examIds.length === 0) {
      return new Map();
    }

    const grades = await this.prisma.grades.findMany({
      where: {
        examId: { in: examIds },
        isDeleted: false,
        score: { not: null },
      },
      select: {
        examId: true,
        score: true,
      },
    });

    const map = new Map<string, ExamGradeRecord[]>();
    for (const row of grades) {
      if (!row.examId || row.score === null) continue;
      const list = map.get(row.examId) ?? [];
      list.push({
        examId: row.examId,
        score: Number(row.score),
      });
      map.set(row.examId, list);
    }
    return map;
  }

  private buildClassPerformanceRows(context: PerformanceContext): ClassExamPerformanceRowEntity[] {
    const groups = new Map<string, ExamPerformanceRecord[]>();

    for (const exam of context.exams) {
      if (!exam.class?.id) continue;
      const rows = groups.get(exam.class.id) || [];
      rows.push(exam);
      groups.set(exam.class.id, rows);
    }

    return this.sortPerformanceRows(
      Array.from(groups.entries()).map(([classId, exams]) => ({
        classId,
        className: exams[0]?.class?.name || 'Unknown Class',
        gradeLevelName: exams[0]?.class?.gradeLevelName || null,
        metrics: this.buildPerformanceSummary(exams, context.gradesByExam),
      })),
      context.sortBy,
      context.sortOrder,
    );
  }

  private buildSubjectPerformanceRows(
    context: PerformanceContext,
  ): SubjectExamPerformanceRowEntity[] {
    const groups = new Map<string, ExamPerformanceRecord[]>();

    for (const exam of context.exams) {
      if (!exam.subject?.id) continue;
      const rows = groups.get(exam.subject.id) || [];
      rows.push(exam);
      groups.set(exam.subject.id, rows);
    }

    return this.sortPerformanceRows(
      Array.from(groups.entries()).map(([subjectId, exams]) => ({
        subjectId,
        subjectName: exams[0]?.subject?.name || 'Unknown Subject',
        subjectNameAr: exams[0]?.subject?.nameAr || null,
        metrics: this.buildPerformanceSummary(exams, context.gradesByExam),
      })),
      context.sortBy,
      context.sortOrder,
    );
  }

  private buildPerformanceSummary(
    exams: ExamPerformanceRecord[],
    gradesByExam: Map<string, ExamGradeRecord[]>,
  ): ExamPerformanceSummaryEntity {
    const totalExams = exams.length;
    const completedExams = exams.filter(
      (exam) => exam.status === ExamOverviewStatusFilter.Completed,
    ).length;
    const upcomingExams = totalExams - completedExams;
    const completedExamIds = new Set(
      exams
        .filter((exam) => exam.status === ExamOverviewStatusFilter.Completed)
        .map((exam) => exam.id),
    );

    let totalResults = 0;
    let passedCount = 0;
    let failedCount = 0;
    let totalScore = 0;
    let examsWithResults = 0;

    for (const exam of exams) {
      const grades = gradesByExam.get(exam.id) ?? [];
      if (grades.length > 0 && completedExamIds.has(exam.id)) {
        examsWithResults += 1;
      }
      for (const grade of grades) {
        totalResults += 1;
        totalScore += grade.score;
        if (grade.score >= exam.passingMarks) {
          passedCount += 1;
        } else {
          failedCount += 1;
        }
      }
    }

    const passRate = totalResults === 0 ? 0 : (passedCount / totalResults) * 100;
    const averageScore = totalResults === 0 ? 0 : totalScore / totalResults;
    const resultCompletenessRate =
      completedExams === 0 ? 0 : (examsWithResults / completedExams) * 100;

    return {
      totalExams,
      upcomingExams,
      completedExams,
      totalResults,
      passedCount,
      failedCount,
      passRate: this.toPercent(passRate),
      averageScore: this.toPercent(averageScore),
      resultCompletenessRate: this.toPercent(resultCompletenessRate),
    };
  }

  private buildPerformanceStatusBreakdown(exams: ExamPerformanceRecord[]) {
    return [
      {
        status: 'UPCOMING' as const,
        totalExams: exams.filter((exam) => exam.status === ExamOverviewStatusFilter.Upcoming)
          .length,
      },
      {
        status: 'COMPLETED' as const,
        totalExams: exams.filter((exam) => exam.status === ExamOverviewStatusFilter.Completed)
          .length,
      },
    ];
  }

  private buildPerformanceTypeBreakdown(
    exams: ExamPerformanceRecord[],
  ): ExamPerformanceTypeBreakdownEntity[] {
    const groups = new Map<ExamType, number>();
    for (const exam of exams) {
      groups.set(exam.type, (groups.get(exam.type) ?? 0) + 1);
    }
    return Array.from(groups.entries()).map(([examType, totalExams]) => ({
      examType,
      totalExams,
    }));
  }

  private sortPerformanceRows<T extends { metrics: ExamPerformanceSummaryEntity }>(
    rows: T[],
    sortBy: ExamPerformanceSortBy,
    sortOrder: ExamPerformanceSortOrder,
  ): T[] {
    const direction = sortOrder === ExamPerformanceSortOrder.Asc ? 1 : -1;
    const key = sortBy as keyof ExamPerformanceSummaryEntity;
    const sorted = [...rows].sort((a, b) => {
      const left = Number(a.metrics[key]);
      const right = Number(b.metrics[key]);
      return (left - right) * direction;
    });
    return sorted;
  }

  private paginateRows<T>(
    rows: T[],
    query: QueryExamPerformanceSummaryDto,
  ): { rows: T[]; total: number; totalPages: number } {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const total = rows.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const start = (page - 1) * limit;
    return {
      rows: rows.slice(start, start + limit),
      total,
      totalPages,
    };
  }

  private buildPerformanceAlerts(
    summary: ExamPerformanceSummaryEntity,
    threshold: number,
  ): ExamReportAlertEntity[] {
    const alerts: ExamReportAlertEntity[] = [];
    if (summary.totalExams === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No exams matched the selected reporting window and filters.',
      });
      return alerts;
    }

    if (summary.passRate < threshold) {
      alerts.push({
        level: summary.passRate < Math.max(50, threshold - 20) ? 'critical' : 'warning',
        code: 'PASS_RATE_BELOW_THRESHOLD',
        message: `Pass rate is ${summary.passRate.toFixed(1)}%, below the configured threshold of ${threshold}%.`,
      });
    }

    if (summary.resultCompletenessRate < 100) {
      alerts.push({
        level: summary.resultCompletenessRate < 50 ? 'critical' : 'warning',
        code: 'RESULT_COMPLETENESS_PENDING',
        message: `Result completeness is ${summary.resultCompletenessRate.toFixed(1)}%; some completed exams still have no recorded scores.`,
      });
    }

    return alerts;
  }

  private async buildContext(
    query: QuerySchoolExamOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<ReportContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const threshold = query.threshold ?? 80;
    const range = await this.resolveDateRange(query, schoolId);

    const where: Prisma.ExamsWhereInput = {
      schoolId,
      examDate: {
        gte: range.dateFrom,
        lte: range.dateTo,
      },
    };

    if (query.academicYearId) where.academicYearId = query.academicYearId;
    if (query.subjectId) where.subjectId = query.subjectId;
    if (query.classId) where.classId = query.classId;
    if (query.examType) where.type = query.examType;
    if (query.gradeLevelId) {
      where.class = {
        gradeLevelId: query.gradeLevelId,
      };
    }

    const school = await this.prisma.schools.findFirst({
      where: { id: schoolId },
      select: { id: true, name: true },
    });

    if (!school) {
      throw new BadRequestException('School scope could not be resolved');
    }

    const examRows = await this.prisma.exams.findMany({
      where,
      select: {
        id: true,
        type: true,
        examDate: true,
        room: true,
        school: { select: { id: true, name: true } },
        subject: { select: { id: true, name: true, nameAr: true } },
        class: {
          select: {
            id: true,
            name: true,
            nameAr: true,
            gradeLevels: {
              select: {
                id: true,
                name: true,
                nameAr: true,
              },
            },
          },
        },
      },
      orderBy: { examDate: 'asc' },
    });

    const todayStart = this.startOfDay(new Date());
    let exams: ExamRecord[] = examRows.map((exam) => ({
      ...exam,
      resultCount: 0,
      status:
        this.startOfDay(exam.examDate) >= todayStart
          ? ExamOverviewStatusFilter.Upcoming
          : ExamOverviewStatusFilter.Completed,
    }));

    if (query.status) {
      exams = exams.filter((exam) => exam.status === query.status);
    }

    const resultCounts = await this.loadResultCounts(exams.map((exam) => exam.id));
    exams = exams.map((exam) => ({
      ...exam,
      resultCount: resultCounts.get(exam.id) ?? 0,
    }));

    return {
      schoolId: school.id,
      schoolName: school.name,
      filtersApplied: {
        ...query,
        dateFrom: range.dateFrom.toISOString().slice(0, 10),
        dateTo: range.dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? ExamOverviewTimeGrain.Day,
      threshold,
      exams,
    };
  }

  private async loadResultCounts(examIds: string[]): Promise<Map<string, number>> {
    if (examIds.length === 0) {
      return new Map();
    }

    const grouped = await this.prisma.grades.groupBy({
      by: ['examId'],
      where: {
        examId: { in: examIds },
        isDeleted: false,
      },
      _count: { _all: true },
    });

    return new Map(
      grouped
        .filter((row) => Boolean(row.examId))
        .map((row) => [row.examId as string, row._count._all]),
    );
  }

  private buildSummary(context: ReportContext): SchoolExamOverviewSummaryEntity {
    const totalExams = context.exams.length;
    const upcomingExams = context.exams.filter(
      (exam) => exam.status === ExamOverviewStatusFilter.Upcoming,
    ).length;
    const completedExams = context.exams.filter(
      (exam) => exam.status === ExamOverviewStatusFilter.Completed,
    ).length;
    const readyExams = context.exams.filter((exam) => this.isReady(exam)).length;
    const missingRoomExams = totalExams - readyExams;
    const readinessRate = totalExams === 0 ? 0 : (readyExams / totalExams) * 100;
    const examsWithResults = context.exams.filter((exam) => exam.resultCount > 0).length;
    const completedExamsWithResults = context.exams.filter(
      (exam) => exam.status === ExamOverviewStatusFilter.Completed && exam.resultCount > 0,
    ).length;
    const resultCoverageRate =
      completedExams === 0 ? 0 : (completedExamsWithResults / completedExams) * 100;

    return {
      schoolId: context.schoolId,
      schoolName: context.schoolName,
      totalExams,
      upcomingExams,
      completedExams,
      readyExams,
      missingRoomExams,
      readinessRate: this.toPercent(readinessRate),
      examsWithResults,
      completedExamsWithResults,
      resultCoverageRate: this.toPercent(resultCoverageRate),
      totalSubjects: new Set(context.exams.map((exam) => exam.subject?.id).filter(Boolean)).size,
      totalClasses: new Set(context.exams.map((exam) => exam.class?.id).filter(Boolean)).size,
    };
  }

  private buildTrend(context: ReportContext): SchoolExamOverviewTrendPointEntity[] {
    const buckets = new Map<string, ExamRecord[]>();

    for (const exam of context.exams) {
      const bucketKey = this.getBucketKey(exam.examDate, context.timeGrain);
      const rows = buckets.get(bucketKey) || [];
      rows.push(exam);
      buckets.set(bucketKey, rows);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, rows]) => {
        const completed = rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Completed);
        const completedWithResults = completed.filter((exam) => exam.resultCount > 0).length;

        return {
          bucketKey,
          label: this.getBucketLabel(bucketKey, context.timeGrain),
          totalExams: rows.length,
          upcomingExams: rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Upcoming)
            .length,
          completedExams: completed.length,
          readyExams: rows.filter((exam) => this.isReady(exam)).length,
          examsWithResults: rows.filter((exam) => exam.resultCount > 0).length,
          resultCoverageRate:
            completed.length === 0
              ? 0
              : this.toPercent((completedWithResults / completed.length) * 100),
        };
      });
  }

  private buildBreakdown(context: ReportContext): SchoolExamOverviewBreakdownEntity {
    return {
      byType: this.buildTypeBreakdown(context.exams),
      byStatus: this.buildStatusBreakdown(context.exams),
      bySubject: this.buildSubjectBreakdown(context.exams),
      byClass: this.buildClassBreakdown(context.exams),
    };
  }

  private buildTypeBreakdown(exams: ExamRecord[]): ExamTypeBreakdownEntity[] {
    const groups = new Map<ExamType, ExamRecord[]>();

    for (const exam of exams) {
      const rows = groups.get(exam.type) || [];
      rows.push(exam);
      groups.set(exam.type, rows);
    }

    return Array.from(groups.entries()).map(([examType, rows]) =>
      this.toTypeBreakdown(examType, rows),
    );
  }

  private buildStatusBreakdown(exams: ExamRecord[]): ExamStatusBreakdownEntity[] {
    const statuses = [ExamOverviewStatusFilter.Upcoming, ExamOverviewStatusFilter.Completed];

    return statuses.map((status) => {
      const rows = exams.filter((exam) => exam.status === status);
      return {
        status,
        totalExams: rows.length,
        readyExams: rows.filter((exam) => this.isReady(exam)).length,
        readinessRate:
          rows.length === 0
            ? 0
            : this.toPercent(
                (rows.filter((exam) => this.isReady(exam)).length / rows.length) * 100,
              ),
        examsWithResults: rows.filter((exam) => exam.resultCount > 0).length,
        resultCoverageRate:
          rows.length === 0
            ? 0
            : this.toPercent(
                (rows.filter((exam) => exam.resultCount > 0).length / rows.length) * 100,
              ),
      };
    });
  }

  private buildSubjectBreakdown(exams: ExamRecord[]): SubjectExamBreakdownEntity[] {
    const groups = new Map<string, ExamRecord[]>();

    for (const exam of exams) {
      if (!exam.subject?.id) continue;
      const rows = groups.get(exam.subject.id) || [];
      rows.push(exam);
      groups.set(exam.subject.id, rows);
    }

    return Array.from(groups.entries())
      .map(([subjectId, rows]) => {
        const first = rows[0];
        const completed = rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Completed);
        const completedWithResults = completed.filter((exam) => exam.resultCount > 0).length;
        return {
          subjectId,
          subjectName: first.subject?.name || 'Unknown Subject',
          subjectNameAr: first.subject?.nameAr,
          totalExams: rows.length,
          upcomingExams: rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Upcoming)
            .length,
          completedExams: completed.length,
          readinessRate: this.rate(rows, (exam) => this.isReady(exam)),
          resultCoverageRate:
            completed.length === 0
              ? 0
              : this.toPercent((completedWithResults / completed.length) * 100),
        };
      })
      .sort((a, b) => b.totalExams - a.totalExams);
  }

  private buildClassBreakdown(exams: ExamRecord[]): ClassExamBreakdownEntity[] {
    const groups = new Map<string, ExamRecord[]>();

    for (const exam of exams) {
      if (!exam.class?.id) continue;
      const rows = groups.get(exam.class.id) || [];
      rows.push(exam);
      groups.set(exam.class.id, rows);
    }

    return Array.from(groups.entries())
      .map(([classId, rows]) => {
        const first = rows[0];
        const completed = rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Completed);
        const completedWithResults = completed.filter((exam) => exam.resultCount > 0).length;
        return {
          classId,
          className: first.class?.name || 'Unknown Class',
          gradeLevelName: first.class?.gradeLevels?.name || null,
          totalExams: rows.length,
          upcomingExams: rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Upcoming)
            .length,
          completedExams: completed.length,
          readinessRate: this.rate(rows, (exam) => this.isReady(exam)),
          resultCoverageRate:
            completed.length === 0
              ? 0
              : this.toPercent((completedWithResults / completed.length) * 100),
        };
      })
      .sort((a, b) => b.totalExams - a.totalExams);
  }

  private toTypeBreakdown(examType: ExamType, rows: ExamRecord[]): ExamTypeBreakdownEntity {
    const completed = rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Completed);
    const completedWithResults = completed.filter((exam) => exam.resultCount > 0).length;

    return {
      examType,
      totalExams: rows.length,
      upcomingExams: rows.filter((exam) => exam.status === ExamOverviewStatusFilter.Upcoming)
        .length,
      completedExams: completed.length,
      readyExams: rows.filter((exam) => this.isReady(exam)).length,
      readinessRate: this.rate(rows, (exam) => this.isReady(exam)),
      examsWithResults: rows.filter((exam) => exam.resultCount > 0).length,
      resultCoverageRate:
        completed.length === 0
          ? 0
          : this.toPercent((completedWithResults / completed.length) * 100),
    };
  }

  private buildMetadata(
    context: ReportContext,
    query: QuerySchoolExamOverviewDto,
  ): ExamReportMetadataEntity {
    return {
      reportKey: 'school-exam-overview',
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: query.timeGrain ?? context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private buildAlerts(
    summary: SchoolExamOverviewSummaryEntity,
    threshold: number,
  ): ExamReportAlertEntity[] {
    const alerts: ExamReportAlertEntity[] = [];

    if (summary.totalExams === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_DATA',
        message: 'No exams matched the selected reporting window and filters.',
      });
      return alerts;
    }

    if (summary.readinessRate < threshold) {
      alerts.push({
        level: summary.readinessRate < Math.max(50, threshold - 20) ? 'critical' : 'warning',
        code: 'READINESS_BELOW_THRESHOLD',
        message: `Exam schedule readiness is ${summary.readinessRate.toFixed(1)}%, below the configured threshold of ${threshold}%.`,
      });
    }

    if (summary.completedExams > 0 && summary.resultCoverageRate < 100) {
      alerts.push({
        level: summary.resultCoverageRate < 50 ? 'critical' : 'warning',
        code: 'RESULTS_PENDING',
        message: `${summary.completedExams - summary.completedExamsWithResults} completed exams still do not have recorded results.`,
      });
    }

    if (summary.missingRoomExams > 0) {
      alerts.push({
        level: 'warning',
        code: 'ROOM_ASSIGNMENT_MISSING',
        message: `${summary.missingRoomExams} exams are missing room assignments.`,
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
      throw new BadRequestException('School scope is required for exam reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private async resolveDateRange(
    query: QuerySchoolExamOverviewDto | QueryExamPerformanceSummaryDto | QueryStudentExamReportDto,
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
        `Date range cannot exceed ${maxRangeDays} days for school exam overview reports`,
      );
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

    if (effectiveFrom > effectiveTo) {
      return {
        dateFrom: effectiveFrom,
        dateTo: effectiveTo,
      };
    }

    return {
      dateFrom: effectiveFrom,
      dateTo: effectiveTo,
    };
  }

  private isReady(exam: ExamRecord): boolean {
    return Boolean(exam.room && exam.room.trim());
  }

  private rate(rows: ExamRecord[], predicate: (exam: ExamRecord) => boolean): number {
    if (rows.length === 0) return 0;
    return this.toPercent((rows.filter(predicate).length / rows.length) * 100);
  }

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }

  private getBucketKey(date: Date, grain: ExamOverviewTimeGrain): string {
    const current = new Date(date);
    if (grain === ExamOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === ExamOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: ExamOverviewTimeGrain): string {
    if (grain === ExamOverviewTimeGrain.Month) {
      return bucketKey;
    }

    if (grain === ExamOverviewTimeGrain.Week) {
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
