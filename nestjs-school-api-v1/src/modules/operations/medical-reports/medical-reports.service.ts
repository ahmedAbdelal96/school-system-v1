import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  MedicalConditionTypeFilter,
  MedicalDetailsSortBy,
  MedicalDetailsSortOrder,
  MedicalOverviewTimeGrain,
  QueryMedicalOverviewDto,
} from './dto';
import {
  MedicalActionQueueResponseEntity,
  MedicalActionQueueRowEntity,
  MedicalActionQueueSummaryEntity,
  MedicalClassBreakdownEntity,
  MedicalConditionFollowUpResponseEntity,
  MedicalConditionFollowUpRowEntity,
  MedicalConditionFollowUpSummaryEntity,
  MedicalConditionBreakdownEntity,
  MedicalGradeBreakdownEntity,
  MedicalHighRiskStudentsResponseEntity,
  MedicalHighRiskStudentRowEntity,
  MedicalHighRiskStudentSummaryEntity,
  MedicalOverviewBreakdownEntity,
  MedicalOverviewBreakdownResponseEntity,
  MedicalOverviewDetailRowEntity,
  MedicalOverviewDetailsResponseEntity,
  MedicalOverviewResponseEntity,
  MedicalOverviewSummaryEntity,
  MedicalOverviewTrendPointEntity,
  MedicalOverviewTrendResponseEntity,
  MedicalOperationalStudentDetailResponseEntity,
  MedicalReportAlertEntity,
  MedicalRecurringIncidentResponseEntity,
  MedicalRecurringIncidentRowEntity,
  MedicalRecurringIncidentSummaryEntity,
  MedicalSeverityTrendPointEntity,
  MedicalSeverityTrendResponseEntity,
  MedicalReportMetadataEntity,
} from './entities';

type InternalMedicalRow = {
  recordId: string;
  date: Date;
  studentId: string;
  studentName: string;
  studentNameAr: string | null;
  studentCode: string | null;
  gradeLevelId: string | null;
  gradeLevelName: string | null;
  classId: string | null;
  className: string | null;
  diagnosis: string;
  treatment: string | null;
  doctorName: string | null;
  conditionType: MedicalConditionTypeFilter;
  alertLevel: 'info' | 'warning' | 'critical';
  actionable: boolean;
  visitsInWindow: number;
  recurringVisit: boolean;
};

type InternalContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: MedicalOverviewTimeGrain;
  conditionTypeFilter?: MedicalConditionTypeFilter;
  sortBy: MedicalDetailsSortBy;
  sortOrder: MedicalDetailsSortOrder;
  page: number;
  limit: number;
  rows: InternalMedicalRow[];
  totalStudents: number;
  recurrenceMinVisits: number;
};

@Injectable()
export class MedicalReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(MedicalReportsService.name);
  }

  async getOverview(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'medical-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'medical-overview-trend'),
      summary,
      trend: this.buildTrend(context.rows, context.timeGrain),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'medical-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context.rows),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalOverviewDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    const candidateRows = context.conditionTypeFilter
      ? context.rows
      : context.rows.filter((row) => row.actionable);

    const sortedRows = this.sortRows(candidateRows, context.sortBy, context.sortOrder);
    const total = sortedRows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'medical-overview-details'),
      summary,
      rows: sortedRows.slice(start, start + context.limit).map((row) => this.toDetailEntity(row)),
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

  async getActionQueue(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalActionQueueResponseEntity> {
    const context = await this.buildContext(
      { ...query, actionableOnly: true } as QueryMedicalOverviewDto,
      user,
      currentSchoolId,
    );
    const overviewSummary = this.buildSummary(context);
    const actionRows = this.sortRows(context.rows, context.sortBy, context.sortOrder).map(
      (row) => ({
        ...this.toDetailEntity(row),
        riskScore: this.resolveRiskScore(row),
      }),
    );

    return {
      metadata: this.buildMetadata(context, 'medical-operational-action-queue'),
      summary: this.buildActionQueueSummary(actionRows),
      rows: this.paginateRows(actionRows, context.page, context.limit),
      pagination: this.buildPagination(actionRows.length, context.page, context.limit),
      alerts: this.buildAlerts(overviewSummary),
    };
  }

  async getHighRiskStudents(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalHighRiskStudentsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const overviewSummary = this.buildSummary(context);
    const rows = this.buildHighRiskStudentRows(context).sort((a, b) => {
      if (a.riskLevel !== b.riskLevel) return a.riskLevel === 'high' ? -1 : 1;
      return new Date(b.lastRecordDate).getTime() - new Date(a.lastRecordDate).getTime();
    });

    return {
      metadata: this.buildMetadata(context, 'medical-operational-high-risk-students'),
      summary: this.buildHighRiskStudentSummary(rows),
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(overviewSummary),
    };
  }

  async getConditionFollowUp(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalConditionFollowUpResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const overviewSummary = this.buildSummary(context);
    const rows = this.buildConditionFollowUpRows(context).sort(
      (a, b) => new Date(b.lastRecordDate).getTime() - new Date(a.lastRecordDate).getTime(),
    );

    return {
      metadata: this.buildMetadata(context, 'medical-operational-condition-follow-up'),
      summary: this.buildConditionFollowUpSummary(rows),
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(overviewSummary),
    };
  }

  async getRecurringIncidentFollowUp(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalRecurringIncidentResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const overviewSummary = this.buildSummary(context);
    const rows = this.buildRecurringIncidentRows(context).sort(
      (a, b) => b.incidentRecords - a.incidentRecords,
    );

    return {
      metadata: this.buildMetadata(context, 'medical-operational-recurring-incidents'),
      summary: this.buildRecurringIncidentSummary(rows),
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(overviewSummary),
    };
  }

  async getSeverityTrend(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalSeverityTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'medical-operational-severity-trend'),
      summary,
      trend: this.buildSeverityTrend(context.rows, context.timeGrain),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOperationalStudentDetail(
    studentId: string,
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<MedicalOperationalStudentDetailResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const overviewSummary = this.buildSummary(context);
    const allStudents = this.buildHighRiskStudentRows(context, true);
    const studentSummary = allStudents.find((row) => row.studentId === studentId);

    if (!studentSummary) {
      throw new BadRequestException('Student has no medical records in selected scope');
    }

    const studentRows = this.sortRows(
      context.rows.filter((row) => row.studentId === studentId),
      context.sortBy,
      context.sortOrder,
    ).map((row) => this.toDetailEntity(row));

    return {
      metadata: this.buildMetadata(context, 'medical-operational-student-detail'),
      summary: studentSummary,
      rows: this.paginateRows(studentRows, context.page, context.limit),
      pagination: this.buildPagination(studentRows.length, context.page, context.limit),
      alerts: this.buildAlerts(overviewSummary),
    };
  }

  private async buildContext(
    query: QueryMedicalOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<InternalContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const { dateFrom, dateTo } = this.resolveDateRange(query.dateFrom, query.dateTo);

    const where: Prisma.MedicalRecordsWhereInput = {
      schoolId,
      date: {
        gte: dateFrom,
        lte: dateTo,
      },
      ...(query.studentId ? { studentId: query.studentId } : {}),
      ...(query.doctorName
        ? { doctorName: { contains: query.doctorName, mode: 'insensitive' } }
        : {}),
      ...(query.classId || query.gradeLevelId
        ? {
            students: {
              ...(query.classId ? { classId: query.classId } : {}),
              ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
            },
          }
        : {}),
    };

    const [records, totalStudents] = await Promise.all([
      this.prisma.medicalRecords.findMany({
        where,
        select: {
          id: true,
          date: true,
          diagnosis: true,
          treatment: true,
          doctorName: true,
          students: {
            select: {
              id: true,
              studentCode: true,
              classId: true,
              gradeLevelId: true,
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
              gradeLevels: {
                select: {
                  name: true,
                },
              },
            },
          },
        },
      }),
      this.prisma.students.count({
        where: {
          schoolId,
          isDeleted: false,
          ...(query.classId ? { classId: query.classId } : {}),
          ...(query.gradeLevelId ? { gradeLevelId: query.gradeLevelId } : {}),
        },
      }),
    ]);

    const visitsMap = new Map<string, number>();
    for (const record of records) {
      const studentId = record.students?.id;
      if (!studentId) continue;
      visitsMap.set(studentId, (visitsMap.get(studentId) || 0) + 1);
    }

    const recurrenceMinVisits = query.recurrenceMinVisits ?? 3;
    let rows: InternalMedicalRow[] = records
      .filter((record) =>
        Boolean(record.id && record.students?.id && record.date && record.diagnosis),
      )
      .map((record) => {
        const text = `${record.diagnosis || ''} ${record.treatment || ''}`.toLowerCase();
        const conditionType = this.classifyConditionType(text);
        const visitsInWindow = visitsMap.get(record.students!.id) || 1;
        const recurringVisit = visitsInWindow >= recurrenceMinVisits;
        const alertLevel = this.resolveAlertLevel(
          conditionType,
          record.date || new Date(),
          recurringVisit,
        );
        const actionable =
          alertLevel === 'critical' ||
          conditionType === MedicalConditionTypeFilter.Chronic ||
          conditionType === MedicalConditionTypeFilter.Medication ||
          recurringVisit;

        return {
          recordId: record.id,
          date: new Date(record.date || new Date()),
          studentId: record.students!.id,
          studentName: record.students?.users?.fullName || 'Unknown Student',
          studentNameAr: record.students?.users?.nameAr || null,
          studentCode: record.students?.studentCode || null,
          gradeLevelId: record.students?.gradeLevelId || null,
          gradeLevelName: record.students?.gradeLevels?.name || null,
          classId: record.students?.classId || null,
          className: record.students?.classes?.name || null,
          diagnosis: record.diagnosis,
          treatment: record.treatment || null,
          doctorName: record.doctorName || null,
          conditionType,
          alertLevel,
          actionable,
          visitsInWindow,
          recurringVisit,
        };
      });

    if (query.conditionType) {
      rows = rows.filter((row) => row.conditionType === query.conditionType);
    }
    if (query.alertLevel) {
      rows = rows.filter((row) => row.alertLevel === query.alertLevel);
    }
    if (query.actionableOnly) {
      rows = rows.filter((row) => row.actionable);
    }

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? MedicalOverviewTimeGrain.Day,
      conditionTypeFilter: query.conditionType,
      sortBy: query.sortBy ?? MedicalDetailsSortBy.Date,
      sortOrder: query.sortOrder ?? MedicalDetailsSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      rows,
      totalStudents,
      recurrenceMinVisits,
    };
  }

  private buildSummary(context: InternalContext): MedicalOverviewSummaryEntity {
    const rows = context.rows;
    const incidentCount = rows.filter(
      (row) => row.conditionType === MedicalConditionTypeFilter.Incident,
    ).length;
    const chronicConditionCount = rows.filter(
      (row) => row.conditionType === MedicalConditionTypeFilter.Chronic,
    ).length;
    const medicationFlagCount = rows.filter(
      (row) => row.conditionType === MedicalConditionTypeFilter.Medication,
    ).length;
    const activeAlertCount = rows.filter(
      (row) => row.alertLevel === 'critical' || row.alertLevel === 'warning',
    ).length;
    const recurringVisitorCount = new Set(
      rows.filter((row) => row.recurringVisit).map((row) => row.studentId),
    ).size;
    const studentsWithVisits = new Set(rows.map((row) => row.studentId)).size;

    return {
      totalRecords: rows.length,
      studentsWithVisits,
      incidentCount,
      activeAlertCount,
      chronicConditionCount,
      medicationFlagCount,
      recurringVisitorCount,
      healthOfficeLoadRate:
        context.totalStudents === 0
          ? 0
          : this.toPercent((studentsWithVisits / context.totalStudents) * 100),
    };
  }

  private buildTrend(
    rows: InternalMedicalRow[],
    timeGrain: MedicalOverviewTimeGrain,
  ): MedicalOverviewTrendPointEntity[] {
    const buckets = new Map<string, { total: number; incidents: number; activeAlerts: number }>();

    for (const row of rows) {
      const key = this.getBucketKey(row.date, timeGrain);
      const bucket = buckets.get(key) || { total: 0, incidents: 0, activeAlerts: 0 };
      bucket.total += 1;
      if (row.conditionType === MedicalConditionTypeFilter.Incident) bucket.incidents += 1;
      if (row.alertLevel === 'warning' || row.alertLevel === 'critical') bucket.activeAlerts += 1;
      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucket]) => ({
        bucketKey,
        label: this.getBucketLabel(bucketKey, timeGrain),
        totalRecords: bucket.total,
        incidentCount: bucket.incidents,
        activeAlerts: bucket.activeAlerts,
      }));
  }

  private buildBreakdown(rows: InternalMedicalRow[]): MedicalOverviewBreakdownEntity {
    const byGradeMap = new Map<
      string,
      { gradeLevelName: string; records: number; activeAlerts: number }
    >();
    const byClassMap = new Map<
      string,
      { className: string; records: number; activeAlerts: number }
    >();
    const byConditionMap = new Map<MedicalConditionTypeFilter, number>();

    for (const row of rows) {
      if (row.gradeLevelId) {
        const item = byGradeMap.get(row.gradeLevelId) || {
          gradeLevelName: row.gradeLevelName || 'Unknown Grade',
          records: 0,
          activeAlerts: 0,
        };
        item.records += 1;
        if (row.alertLevel === 'warning' || row.alertLevel === 'critical') item.activeAlerts += 1;
        byGradeMap.set(row.gradeLevelId, item);
      }

      if (row.classId) {
        const item = byClassMap.get(row.classId) || {
          className: row.className || 'Unknown Class',
          records: 0,
          activeAlerts: 0,
        };
        item.records += 1;
        if (row.alertLevel === 'warning' || row.alertLevel === 'critical') item.activeAlerts += 1;
        byClassMap.set(row.classId, item);
      }

      byConditionMap.set(row.conditionType, (byConditionMap.get(row.conditionType) || 0) + 1);
    }

    const total = rows.length || 1;

    const byGrade: MedicalGradeBreakdownEntity[] = Array.from(byGradeMap.entries())
      .map(([gradeLevelId, value]) => ({
        gradeLevelId,
        gradeLevelName: value.gradeLevelName,
        records: value.records,
        activeAlerts: value.activeAlerts,
      }))
      .sort((a, b) => b.records - a.records);

    const byClass: MedicalClassBreakdownEntity[] = Array.from(byClassMap.entries())
      .map(([classId, value]) => ({
        classId,
        className: value.className,
        records: value.records,
        activeAlerts: value.activeAlerts,
      }))
      .sort((a, b) => b.records - a.records);

    const byConditionType: MedicalConditionBreakdownEntity[] = [
      MedicalConditionTypeFilter.Incident,
      MedicalConditionTypeFilter.Chronic,
      MedicalConditionTypeFilter.Medication,
      MedicalConditionTypeFilter.General,
    ].map((conditionType) => {
      const count = byConditionMap.get(conditionType) || 0;
      return {
        conditionType,
        records: count,
        percentage: this.toPercent((count / total) * 100),
      };
    });

    return {
      byGrade,
      byClass,
      byConditionType,
    };
  }

  private sortRows(
    rows: InternalMedicalRow[],
    sortBy: MedicalDetailsSortBy,
    sortOrder: MedicalDetailsSortOrder,
  ): InternalMedicalRow[] {
    const direction = sortOrder === MedicalDetailsSortOrder.Asc ? 1 : -1;
    const levelWeight: Record<'info' | 'warning' | 'critical', number> = {
      info: 1,
      warning: 2,
      critical: 3,
    };

    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case MedicalDetailsSortBy.AlertLevel:
          return (levelWeight[a.alertLevel] - levelWeight[b.alertLevel]) * direction;
        case MedicalDetailsSortBy.VisitsInWindow:
          return (a.visitsInWindow - b.visitsInWindow) * direction;
        case MedicalDetailsSortBy.ConditionType:
          return a.conditionType.localeCompare(b.conditionType) * direction;
        case MedicalDetailsSortBy.Date:
        default:
          return (a.date.getTime() - b.date.getTime()) * direction;
      }
    });
  }

  private toDetailEntity(row: InternalMedicalRow): MedicalOverviewDetailRowEntity {
    return {
      recordId: row.recordId,
      date: row.date.toISOString().slice(0, 10),
      studentId: row.studentId,
      studentName: row.studentName,
      studentNameAr: row.studentNameAr,
      studentCode: row.studentCode,
      gradeLevelName: row.gradeLevelName,
      className: row.className,
      conditionType: row.conditionType,
      alertLevel: row.alertLevel,
      diagnosis: row.diagnosis,
      treatment: row.treatment,
      doctorName: row.doctorName,
      visitsInWindow: row.visitsInWindow,
      recurringVisit: row.recurringVisit,
      actionable: row.actionable,
    };
  }

  private buildActionQueueSummary(
    rows: MedicalActionQueueRowEntity[],
  ): MedicalActionQueueSummaryEntity {
    return {
      totalActionItems: rows.length,
      criticalItems: rows.filter((row) => row.alertLevel === 'critical').length,
      warningItems: rows.filter((row) => row.alertLevel === 'warning').length,
      recurringItems: rows.filter((row) => row.recurringVisit).length,
    };
  }

  private buildHighRiskStudentRows(
    context: InternalContext,
    includeMedium: boolean = false,
  ): MedicalHighRiskStudentRowEntity[] {
    const byStudent = new Map<string, InternalMedicalRow[]>();
    for (const row of context.rows) {
      const list = byStudent.get(row.studentId) ?? [];
      list.push(row);
      byStudent.set(row.studentId, list);
    }

    const severityWeight: Record<'info' | 'warning' | 'critical', number> = {
      info: 1,
      warning: 2,
      critical: 3,
    };

    return Array.from(byStudent.entries())
      .map(([, rows]) => {
        const incidentCount = rows.filter(
          (row) => row.conditionType === MedicalConditionTypeFilter.Incident,
        ).length;
        const chronicCount = rows.filter(
          (row) => row.conditionType === MedicalConditionTypeFilter.Chronic,
        ).length;
        const medicationCount = rows.filter(
          (row) => row.conditionType === MedicalConditionTypeFilter.Medication,
        ).length;
        const recurringVisit = rows.some((row) => row.recurringVisit);
        const highestAlertLevel = rows.reduce<'info' | 'warning' | 'critical'>((acc, row) => {
          return severityWeight[row.alertLevel] > severityWeight[acc] ? row.alertLevel : acc;
        }, 'info');
        const lastRecord = rows.reduce(
          (latest, row) => (row.date.getTime() > latest.getTime() ? row.date : latest),
          rows[0].date,
        );
        const riskLevel: 'high' | 'medium' =
          highestAlertLevel === 'critical' ||
          incidentCount >= context.recurrenceMinVisits ||
          chronicCount + medicationCount >= context.recurrenceMinVisits
            ? 'high'
            : 'medium';

        return {
          studentId: rows[0].studentId,
          studentName: rows[0].studentName,
          studentNameAr: rows[0].studentNameAr,
          studentCode: rows[0].studentCode,
          gradeLevelName: rows[0].gradeLevelName,
          className: rows[0].className,
          totalRecords: rows.length,
          incidentCount,
          chronicCount,
          medicationCount,
          recurringVisit,
          highestAlertLevel,
          riskLevel,
          lastRecordDate: lastRecord.toISOString().slice(0, 10),
        };
      })
      .filter((row) => includeMedium || row.riskLevel === 'high');
  }

  private buildHighRiskStudentSummary(
    rows: MedicalHighRiskStudentRowEntity[],
  ): MedicalHighRiskStudentSummaryEntity {
    return {
      totalHighRiskStudents: rows.length,
      highRiskStudents: rows.filter((row) => row.riskLevel === 'high').length,
      mediumRiskStudents: rows.filter((row) => row.riskLevel === 'medium').length,
    };
  }

  private buildConditionFollowUpRows(
    context: InternalContext,
  ): MedicalConditionFollowUpRowEntity[] {
    const relevant = context.rows.filter(
      (row) =>
        row.conditionType === MedicalConditionTypeFilter.Chronic ||
        row.conditionType === MedicalConditionTypeFilter.Medication,
    );
    const byStudent = new Map<string, InternalMedicalRow[]>();
    for (const row of relevant) {
      const list = byStudent.get(row.studentId) ?? [];
      list.push(row);
      byStudent.set(row.studentId, list);
    }

    return Array.from(byStudent.values()).map((rows) => {
      const chronicRecords = rows.filter(
        (row) => row.conditionType === MedicalConditionTypeFilter.Chronic,
      ).length;
      const medicationRecords = rows.filter(
        (row) => row.conditionType === MedicalConditionTypeFilter.Medication,
      ).length;
      const lastRecord = rows.reduce(
        (latest, row) => (row.date.getTime() > latest.getTime() ? row.date : latest),
        rows[0].date,
      );
      const hasCritical = rows.some((row) => row.alertLevel === 'critical');
      return {
        studentId: rows[0].studentId,
        studentName: rows[0].studentName,
        studentNameAr: rows[0].studentNameAr,
        studentCode: rows[0].studentCode,
        className: rows[0].className,
        chronicRecords,
        medicationRecords,
        lastRecordDate: lastRecord.toISOString().slice(0, 10),
        followUpSeverity: hasCritical ? 'critical' : 'warning',
      };
    });
  }

  private buildConditionFollowUpSummary(
    rows: MedicalConditionFollowUpRowEntity[],
  ): MedicalConditionFollowUpSummaryEntity {
    return {
      totalFollowUpStudents: rows.length,
      chronicFollowUpStudents: rows.filter((row) => row.chronicRecords > 0).length,
      medicationFollowUpStudents: rows.filter((row) => row.medicationRecords > 0).length,
    };
  }

  private buildRecurringIncidentRows(
    context: InternalContext,
  ): MedicalRecurringIncidentRowEntity[] {
    const incidentRows = context.rows.filter(
      (row) => row.conditionType === MedicalConditionTypeFilter.Incident,
    );
    const byStudent = new Map<string, InternalMedicalRow[]>();
    for (const row of incidentRows) {
      const list = byStudent.get(row.studentId) ?? [];
      list.push(row);
      byStudent.set(row.studentId, list);
    }

    return Array.from(byStudent.values())
      .map((rows) => {
        const incidentRecords = rows.length;
        const criticalIncidents = rows.filter((row) => row.alertLevel === 'critical').length;
        const lastRecord = rows.reduce(
          (latest, row) => (row.date.getTime() > latest.getTime() ? row.date : latest),
          rows[0].date,
        );

        return {
          studentId: rows[0].studentId,
          studentName: rows[0].studentName,
          studentNameAr: rows[0].studentNameAr,
          studentCode: rows[0].studentCode,
          className: rows[0].className,
          incidentRecords,
          criticalIncidents,
          lastIncidentDate: lastRecord.toISOString().slice(0, 10),
        };
      })
      .filter((row) => row.incidentRecords >= context.recurrenceMinVisits);
  }

  private buildRecurringIncidentSummary(
    rows: MedicalRecurringIncidentRowEntity[],
  ): MedicalRecurringIncidentSummaryEntity {
    return {
      totalStudentsWithRecurringIncidents: rows.length,
      totalRecurringIncidentRecords: rows.reduce((sum, row) => sum + row.incidentRecords, 0),
    };
  }

  private buildSeverityTrend(
    rows: InternalMedicalRow[],
    timeGrain: MedicalOverviewTimeGrain,
  ): MedicalSeverityTrendPointEntity[] {
    const buckets = new Map<
      string,
      { infoCount: number; warningCount: number; criticalCount: number }
    >();
    for (const row of rows) {
      const key = this.getBucketKey(row.date, timeGrain);
      const bucket = buckets.get(key) ?? { infoCount: 0, warningCount: 0, criticalCount: 0 };
      if (row.alertLevel === 'critical') bucket.criticalCount += 1;
      else if (row.alertLevel === 'warning') bucket.warningCount += 1;
      else bucket.infoCount += 1;
      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucket]) => ({
        bucketKey,
        label: this.getBucketLabel(bucketKey, timeGrain),
        ...bucket,
      }));
  }

  private resolveRiskScore(row: InternalMedicalRow): number {
    let score = 0;
    if (row.alertLevel === 'critical') score += 6;
    if (row.alertLevel === 'warning') score += 3;
    if (row.conditionType === MedicalConditionTypeFilter.Chronic) score += 2;
    if (row.conditionType === MedicalConditionTypeFilter.Medication) score += 2;
    if (row.recurringVisit) score += 2;
    score += Math.min(row.visitsInWindow, 5);
    return score;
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

  private buildAlerts(summary: MedicalOverviewSummaryEntity): MedicalReportAlertEntity[] {
    const alerts: MedicalReportAlertEntity[] = [];

    if (summary.totalRecords === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_MEDICAL_RECORDS',
        message: 'No medical records matched the selected filters.',
      });
      return alerts;
    }

    if (summary.activeAlertCount > 0) {
      alerts.push({
        level: summary.activeAlertCount > 30 ? 'critical' : 'warning',
        code: 'ACTIVE_MEDICAL_ALERTS',
        message: `${summary.activeAlertCount} active medical alerts require follow-up.`,
      });
    }

    if (summary.recurringVisitorCount > 0) {
      alerts.push({
        level: 'warning',
        code: 'RECURRING_HEALTH_OFFICE_VISITS',
        message: `${summary.recurringVisitorCount} students have recurring health office visits.`,
      });
    }

    return alerts;
  }

  private buildMetadata(context: InternalContext, reportKey: string): MedicalReportMetadataEntity {
    return {
      reportKey,
      generatedAt: new Date(),
      scope: 'school',
      timeGrain: context.timeGrain,
      filtersApplied: context.filtersApplied,
    };
  }

  private classifyConditionType(text: string): MedicalConditionTypeFilter {
    const incidentTerms = [
      'injury',
      'accident',
      'wound',
      'fracture',
      'burn',
      'trauma',
      'fall',
      '?????',
      '????',
      '???',
      '???',
      '???',
      '????',
    ];

    const chronicTerms = [
      'asthma',
      'diabetes',
      'epilepsy',
      'allergy',
      'heart',
      'chronic',
      '???',
      '???',
      '???',
      '??????',
      '????',
      '???',
    ];

    const medicationTerms = [
      'daily',
      'weekly',
      'dose',
      'medication',
      'tablet',
      'capsule',
      'insulin',
      'inhaler',
      '????',
      '????',
      '????',
      '??????',
      '???????',
      '????',
    ];

    if (incidentTerms.some((term) => text.includes(term)))
      return MedicalConditionTypeFilter.Incident;
    if (chronicTerms.some((term) => text.includes(term))) return MedicalConditionTypeFilter.Chronic;
    if (medicationTerms.some((term) => text.includes(term))) {
      return MedicalConditionTypeFilter.Medication;
    }

    return MedicalConditionTypeFilter.General;
  }

  private resolveAlertLevel(
    conditionType: MedicalConditionTypeFilter,
    recordDate: Date,
    recurringVisit: boolean,
  ): 'info' | 'warning' | 'critical' {
    const daysSinceRecord = Math.floor((Date.now() - recordDate.getTime()) / 86_400_000);

    if (conditionType === MedicalConditionTypeFilter.Incident && daysSinceRecord <= 14) {
      return 'critical';
    }

    if (
      conditionType === MedicalConditionTypeFilter.Chronic ||
      conditionType === MedicalConditionTypeFilter.Medication ||
      recurringVisit
    ) {
      return 'warning';
    }

    return 'info';
  }

  private resolveSchoolScope(
    requestedSchoolId: string | undefined,
    user: any,
    currentSchoolId?: string,
  ): string {
    const effectiveSchoolId = requestedSchoolId || currentSchoolId || user?.schoolId;

    if (!effectiveSchoolId) {
      throw new BadRequestException('School scope is required for medical reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private resolveDateRange(
    dateFromRaw: string,
    dateToRaw: string,
  ): { dateFrom: Date; dateTo: Date } {
    const dateFrom = this.startOfDay(new Date(dateFromRaw));
    const dateTo = this.endOfDay(new Date(dateToRaw));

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
        `Date range cannot exceed ${maxRangeDays} days for medical reports`,
      );
    }

    return { dateFrom, dateTo };
  }

  private getBucketKey(date: Date, grain: MedicalOverviewTimeGrain): string {
    const current = new Date(date);

    if (grain === MedicalOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === MedicalOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: MedicalOverviewTimeGrain): string {
    if (grain === MedicalOverviewTimeGrain.Month) return bucketKey;
    if (grain === MedicalOverviewTimeGrain.Week) return `Week of ${bucketKey}`;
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

  private toPercent(value: number): number {
    return Number(value.toFixed(2));
  }
}
