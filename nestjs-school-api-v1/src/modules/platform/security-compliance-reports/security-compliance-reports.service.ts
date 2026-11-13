import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  QuerySecurityComplianceOverviewDto,
  SecurityComplianceDetailsSortBy,
  SecurityComplianceDetailsSortOrder,
  SecurityComplianceLevelFilter,
  SecurityComplianceTimeGrain,
} from './dto';
import {
  SecurityComplianceActionQueueResponseEntity,
  SecurityComplianceActionQueueRowEntity,
  SecurityComplianceActorDrilldownResponseEntity,
  SecurityComplianceAlertEntity,
  SecurityComplianceBreakdownEntity,
  SecurityComplianceBreakdownResponseEntity,
  SecurityComplianceDetailRowEntity,
  SecurityComplianceDetailsResponseEntity,
  SecurityComplianceFollowUpResponseEntity,
  SecurityComplianceIpDrilldownResponseEntity,
  SecurityComplianceMetadataEntity,
  SecurityComplianceOperationalDetailResponseEntity,
  SecurityComplianceOverviewResponseEntity,
  SecurityComplianceRecurrenceResponseEntity,
  SecurityComplianceSummaryEntity,
  SecurityComplianceTrendPointEntity,
  SecurityComplianceTrendResponseEntity,
} from './entities';

type InternalFailedLogin = {
  id: string;
  actorKey: string;
  actorLabel: string;
  sourceIp: string | null;
  reason: string;
  createdAt: Date;
};
type InternalLockedUser = {
  actorKey: string;
  actorLabel: string;
  sourceIp: string | null;
  createdAt: Date;
};
type InternalAuditEvent = {
  id: string;
  actorKey: string;
  actorLabel: string;
  action: string;
  category: string;
  entity: string;
  severity: string;
  sourceIp: string | null;
  createdAt: Date;
};

type InternalContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: SecurityComplianceTimeGrain;
  sortBy: SecurityComplianceDetailsSortBy;
  sortOrder: SecurityComplianceDetailsSortOrder;
  page: number;
  limit: number;
  level?: SecurityComplianceLevelFilter;
  actor?: string;
  sourceIp?: string;
  category?: string;
  itemType?: string;
  action?: string;
  entity?: string;
  actionableOnly: boolean;
  recurrenceThreshold: number;
  dateFrom: Date;
  dateTo: Date;
  failedLogins: InternalFailedLogin[];
  lockedUsers: InternalLockedUser[];
  auditEvents: InternalAuditEvent[];
};

@Injectable()
export class SecurityComplianceReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(SecurityComplianceReportsService.name);
  }

  async getOverview(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-overview-trend'),
      summary,
      trend: this.buildTrend(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.sortDetailsRows(
      this.filterDetailsRows(this.buildDetailRows(context), context),
      context.sortBy,
      context.sortOrder,
    );
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-overview-details'),
      summary,
      rows: paged.rows,
      pagination: { ...paged.pagination, sortBy: context.sortBy, sortOrder: context.sortOrder },
      alerts: this.buildAlerts(summary),
    };
  }

  async getActionQueue(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceActionQueueResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const actionable = this.filterDetailsRows(this.buildDetailRows(context), {
      ...context,
      actionableOnly: true,
    });
    const scored: SecurityComplianceActionQueueRowEntity[] = actionable
      .map((row) => ({ ...row, priorityScore: this.priorityScore(row) }))
      .sort(
        (a, b) =>
          b.priorityScore - a.priorityScore ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    const paged = this.paginate(scored, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-action-queue'),
      summary: {
        totalItems: actionable.length,
        criticalItems: actionable.filter((row) => row.level === 'critical').length,
        warningItems: actionable.filter((row) => row.level === 'warning').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getActorInvestigations(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceActorDrilldownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildActorDrilldownRows(context)
      .filter((row) => this.matchesText(row.actor, context.actor))
      .sort((a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime());
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-investigations-actors'),
      summary: {
        totalActors: rows.length,
        criticalActors: rows.filter((row) => row.highestLevel === 'critical').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getIpInvestigations(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceIpDrilldownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildIpDrilldownRows(context)
      .filter((row) => this.matchesText(row.sourceIp, context.sourceIp))
      .sort((a, b) => new Date(b.lastActivityAt).getTime() - new Date(a.lastActivityAt).getTime());
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-investigations-ips'),
      summary: {
        totalIps: rows.length,
        criticalIps: rows.filter((row) => row.highestLevel === 'critical').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getPolicyRecurrence(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceRecurrenceResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildPolicyRecurrenceRows(context)
      .filter(
        (row) =>
          !(
            context.action &&
            row.recurrenceType === 'action' &&
            !this.matchesText(row.key, context.action)
          ) &&
          !(
            context.entity &&
            row.recurrenceType === 'entity' &&
            !this.matchesText(row.key, context.entity)
          ),
      )
      .sort(
        (a, b) =>
          b.occurrences - a.occurrences ||
          new Date(b.lastSeenAt).getTime() - new Date(a.lastSeenAt).getTime(),
      );
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-policy-recurrence'),
      summary: {
        totalRecurringItems: rows.length,
        criticalRecurringItems: rows.filter((row) => row.level === 'critical').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }
  async getSuspiciousActorsFollowUp(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceFollowUpResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildSuspiciousActorRows(context)
      .filter((row) => this.matchesText(row.key, context.actor))
      .sort((a, b) => b.criticalEvents - a.criticalEvents || b.failedLogins - a.failedLogins);
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-suspicious-actors-follow-up'),
      summary: {
        totalRows: rows.length,
        criticalRows: rows.filter((row) => row.level === 'critical').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getSuspiciousIpsFollowUp(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceFollowUpResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildSuspiciousIpRows(context)
      .filter((row) => this.matchesText(row.key, context.sourceIp))
      .sort((a, b) => b.criticalEvents - a.criticalEvents || b.failedLogins - a.failedLogins);
    const paged = this.paginate(rows, context.page, context.limit);
    return {
      metadata: this.buildMetadata(context, 'security-compliance-suspicious-ips-follow-up'),
      summary: {
        totalRows: rows.length,
        criticalRows: rows.filter((row) => row.level === 'critical').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getActorDetail(
    actorId: string,
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceOperationalDetailResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const allRows = this.filterDetailsRows(this.buildDetailRows(context), context);
    const rows = allRows.filter((row) => this.matchesActorId(actorId, row.actor));
    const paged = this.paginate(
      this.sortDetailsRows(rows, context.sortBy, context.sortOrder),
      context.page,
      context.limit,
    );
    return {
      metadata: this.buildMetadata(context, 'security-compliance-operational-actor-detail'),
      detail: {
        key: actorId,
        detailType: 'actor',
        failedLogins: rows.filter((row) => row.itemType === 'failed_login').length,
        lockedUsers: rows.filter((row) => row.itemType === 'locked_user').length,
        suspiciousEvents: rows.filter((row) => row.itemType === 'suspicious_ip').length,
        auditEvents: rows.filter((row) => row.itemType === 'audit_activity').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  async getIpDetail(
    sourceIp: string,
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<SecurityComplianceOperationalDetailResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const allRows = this.filterDetailsRows(this.buildDetailRows(context), context);
    const rows = allRows.filter((row) => (row.sourceIp || '') === sourceIp);
    const paged = this.paginate(
      this.sortDetailsRows(rows, context.sortBy, context.sortOrder),
      context.page,
      context.limit,
    );
    return {
      metadata: this.buildMetadata(context, 'security-compliance-operational-ip-detail'),
      detail: {
        key: sourceIp,
        detailType: 'ip',
        failedLogins: rows.filter((row) => row.itemType === 'failed_login').length,
        lockedUsers: rows.filter((row) => row.itemType === 'locked_user').length,
        suspiciousEvents: rows.filter((row) => row.itemType === 'suspicious_ip').length,
        auditEvents: rows.filter((row) => row.itemType === 'audit_activity').length,
      },
      rows: paged.rows,
      pagination: paged.pagination,
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QuerySecurityComplianceOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<InternalContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const { dateFrom, dateTo } = this.resolveDateRange(query.dateFrom, query.dateTo);

    const [failedLoginsRaw, lockedUsersRaw, auditRaw] = await Promise.all([
      this.prisma.loginHistory.findMany({
        where: {
          status: 'failed',
          user: { schoolId, isDeleted: false },
          loginAt: { gte: dateFrom, lte: dateTo },
        },
        select: {
          id: true,
          email: true,
          userId: true,
          ipAddress: true,
          failureReason: true,
          loginAt: true,
          user: { select: { fullName: true, email: true } },
        },
      }),
      this.prisma.users.findMany({
        where: { schoolId, status: 'Locked', isDeleted: false },
        select: { id: true, fullName: true, email: true, lastFailedLogin: true, updatedAt: true },
      }),
      this.prisma.auditLogs.findMany({
        where: {
          users: { schoolId, isDeleted: false },
          createdAt: { gte: dateFrom, lte: dateTo },
        },
        select: {
          id: true,
          userId: true,
          action: true,
          category: true,
          resourceType: true,
          ipAddress: true,
          severity: true,
          createdAt: true,
          users: { select: { fullName: true, email: true } },
        },
      }),
    ]);

    return {
      schoolId,
      filtersApplied: {
        ...query,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? SecurityComplianceTimeGrain.Day,
      sortBy: query.sortBy ?? SecurityComplianceDetailsSortBy.CreatedAt,
      sortOrder: query.sortOrder ?? SecurityComplianceDetailsSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      level: query.level,
      actor: query.actor,
      sourceIp: query.sourceIp,
      category: query.category,
      itemType: query.itemType,
      action: query.action,
      entity: query.entity,
      actionableOnly: query.actionableOnly ?? false,
      recurrenceThreshold: query.recurrenceThreshold ?? 3,
      dateFrom,
      dateTo,
      failedLogins: failedLoginsRaw.map((row) => ({
        id: row.id,
        actorKey: row.userId || row.email || 'unknown',
        actorLabel: row.user?.fullName || row.user?.email || row.email || 'Unknown user',
        sourceIp: row.ipAddress || null,
        reason: row.failureReason || 'Authentication failure',
        createdAt: row.loginAt,
      })),
      lockedUsers: lockedUsersRaw.map((row) => ({
        actorKey: row.id,
        actorLabel: row.fullName || row.email || row.id,
        sourceIp: null,
        createdAt: row.lastFailedLogin || row.updatedAt || new Date(),
      })),
      auditEvents: auditRaw.map((row) => ({
        id: String(row.id),
        actorKey: row.userId || row.users?.email || 'unknown',
        actorLabel: row.users?.fullName || row.users?.email || 'Unknown user',
        action: row.action || 'unknown_action',
        category: row.category || 'general',
        entity: row.resourceType || 'unknown_entity',
        severity: (row.severity || 'info').toLowerCase(),
        sourceIp: row.ipAddress || null,
        createdAt: row.createdAt || new Date(),
      })),
    };
  }

  private buildSummary(context: InternalContext): SecurityComplianceSummaryEntity {
    return {
      failedLoginCount: context.failedLogins.length,
      failedLoginUniqueUsers: new Set(context.failedLogins.map((row) => row.actorKey)).size,
      failedLoginUniqueIps: new Set(
        context.failedLogins
          .map((row) => row.sourceIp)
          .filter((value): value is string => Boolean(value)),
      ).size,
      lockedUsersCount: context.lockedUsers.length,
      suspiciousIpCount: this.buildSuspiciousIpRows(context).length,
      auditActivityCount: context.auditEvents.length,
      criticalAuditCount: context.auditEvents.filter(
        (row) => this.normalizeLevel(row.severity) === 'critical',
      ).length,
    };
  }
  private buildTrend(context: InternalContext): SecurityComplianceTrendPointEntity[] {
    const buckets = new Map<
      string,
      {
        failedLogins: number;
        lockedUsers: number;
        suspiciousEvents: number;
        auditActivities: number;
      }
    >();

    for (const row of context.failedLogins) {
      const key = this.bucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        failedLogins: 0,
        lockedUsers: 0,
        suspiciousEvents: 0,
        auditActivities: 0,
      };
      bucket.failedLogins += 1;
      buckets.set(key, bucket);
    }
    for (const row of context.lockedUsers) {
      const key = this.bucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        failedLogins: 0,
        lockedUsers: 0,
        suspiciousEvents: 0,
        auditActivities: 0,
      };
      bucket.lockedUsers += 1;
      buckets.set(key, bucket);
    }
    for (const row of this.buildSuspiciousIpRows(context)) {
      const key = this.bucketKey(new Date(row.lastSeenAt), context.timeGrain);
      const bucket = buckets.get(key) || {
        failedLogins: 0,
        lockedUsers: 0,
        suspiciousEvents: 0,
        auditActivities: 0,
      };
      bucket.suspiciousEvents += row.failedLogins + row.criticalEvents;
      buckets.set(key, bucket);
    }
    for (const row of context.auditEvents) {
      const key = this.bucketKey(row.createdAt, context.timeGrain);
      const bucket = buckets.get(key) || {
        failedLogins: 0,
        lockedUsers: 0,
        suspiciousEvents: 0,
        auditActivities: 0,
      };
      bucket.auditActivities += 1;
      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, value]) => ({
        bucketKey,
        label: this.bucketLabel(bucketKey, context.timeGrain),
        failedLogins: value.failedLogins,
        lockedUsers: value.lockedUsers,
        suspiciousEvents: value.suspiciousEvents,
        auditActivities: value.auditActivities,
      }));
  }

  private buildBreakdown(context: InternalContext): SecurityComplianceBreakdownEntity {
    const byActionMap = new Map<string, number>();
    const byEntityMap = new Map<string, number>();
    const bySeverityMap = new Map<string, number>();
    for (const event of context.auditEvents) {
      byActionMap.set(event.action, (byActionMap.get(event.action) || 0) + 1);
      byEntityMap.set(event.entity, (byEntityMap.get(event.entity) || 0) + 1);
      const level = this.normalizeLevel(event.severity);
      bySeverityMap.set(level, (bySeverityMap.get(level) || 0) + 1);
    }
    return {
      byAction: Array.from(byActionMap.entries())
        .map(([action, count]) => ({ action, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20),
      byEntity: Array.from(byEntityMap.entries())
        .map(([entity, count]) => ({ entity, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 20),
      bySeverity: Array.from(bySeverityMap.entries())
        .map(([severity, count]) => ({ severity, count }))
        .sort((a, b) => b.count - a.count),
    };
  }

  private buildDetailRows(context: InternalContext): SecurityComplianceDetailRowEntity[] {
    const rows: SecurityComplianceDetailRowEntity[] = [];
    for (const failed of context.failedLogins) {
      rows.push({
        id: failed.id,
        itemType: 'failed_login',
        level: 'warning',
        title: 'Failed login attempt',
        actor: failed.actorLabel,
        category: 'authentication',
        sourceIp: failed.sourceIp,
        createdAt: failed.createdAt.toISOString(),
        reason: failed.reason,
      });
    }
    for (const locked of context.lockedUsers) {
      rows.push({
        id: `locked-${locked.actorKey}`,
        itemType: 'locked_user',
        level: 'critical',
        title: 'Locked account requires review',
        actor: locked.actorLabel,
        category: 'account_lock',
        sourceIp: null,
        createdAt: locked.createdAt.toISOString(),
        reason: 'User account remains locked.',
      });
    }
    for (const suspicious of this.buildSuspiciousIpRows(context)) {
      rows.push({
        id: `suspicious-${suspicious.key}`,
        itemType: 'suspicious_ip',
        level: suspicious.level,
        title: 'Suspicious IP activity',
        actor: null,
        category: 'suspicious_access',
        sourceIp: suspicious.key,
        createdAt: suspicious.lastSeenAt,
        reason: `${suspicious.failedLogins} failed logins, ${suspicious.criticalEvents} critical events`,
      });
    }
    for (const audit of context.auditEvents) {
      const level = this.normalizeLevel(audit.severity);
      rows.push({
        id: `audit-${audit.id}`,
        itemType: 'audit_activity',
        level,
        title: `${audit.action} on ${audit.entity}`,
        actor: audit.actorLabel,
        category: audit.category,
        sourceIp: audit.sourceIp,
        createdAt: audit.createdAt.toISOString(),
        reason: `${level.toUpperCase()} audit event in ${audit.category}`,
      });
    }
    return rows;
  }

  private buildActorDrilldownRows(context: InternalContext) {
    const map = new Map<
      string,
      {
        actor: string;
        failedLogins: number;
        lockedEvents: number;
        auditEvents: number;
        level: 'info' | 'warning' | 'critical';
        lastAt: Date;
      }
    >();
    for (const row of context.failedLogins) {
      const current = map.get(row.actorKey) || {
        actor: row.actorLabel,
        failedLogins: 0,
        lockedEvents: 0,
        auditEvents: 0,
        level: 'info' as const,
        lastAt: row.createdAt,
      };
      current.failedLogins += 1;
      current.level = this.maxLevel(current.level, 'warning');
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.actorKey, current);
    }
    for (const row of context.lockedUsers) {
      const current = map.get(row.actorKey) || {
        actor: row.actorLabel,
        failedLogins: 0,
        lockedEvents: 0,
        auditEvents: 0,
        level: 'info' as const,
        lastAt: row.createdAt,
      };
      current.lockedEvents += 1;
      current.level = this.maxLevel(current.level, 'critical');
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.actorKey, current);
    }
    for (const row of context.auditEvents) {
      const current = map.get(row.actorKey) || {
        actor: row.actorLabel,
        failedLogins: 0,
        lockedEvents: 0,
        auditEvents: 0,
        level: 'info' as const,
        lastAt: row.createdAt,
      };
      current.auditEvents += 1;
      current.level = this.maxLevel(current.level, this.normalizeLevel(row.severity));
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.actorKey, current);
    }
    return Array.from(map.values()).map((row) => ({
      actor: row.actor,
      failedLogins: row.failedLogins,
      lockedEvents: row.lockedEvents,
      auditEvents: row.auditEvents,
      highestLevel: row.level,
      lastActivityAt: row.lastAt.toISOString(),
    }));
  }

  private buildIpDrilldownRows(context: InternalContext) {
    const map = new Map<
      string,
      {
        failedLogins: number;
        suspiciousEvents: number;
        auditEvents: number;
        level: 'info' | 'warning' | 'critical';
        lastAt: Date;
      }
    >();
    for (const row of context.failedLogins) {
      if (!row.sourceIp) continue;
      const current = map.get(row.sourceIp) || {
        failedLogins: 0,
        suspiciousEvents: 0,
        auditEvents: 0,
        level: 'info' as const,
        lastAt: row.createdAt,
      };
      current.failedLogins += 1;
      current.level = this.maxLevel(current.level, 'warning');
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.sourceIp, current);
    }
    for (const row of context.auditEvents) {
      if (!row.sourceIp) continue;
      const current = map.get(row.sourceIp) || {
        failedLogins: 0,
        suspiciousEvents: 0,
        auditEvents: 0,
        level: 'info' as const,
        lastAt: row.createdAt,
      };
      current.auditEvents += 1;
      current.level = this.maxLevel(current.level, this.normalizeLevel(row.severity));
      if (this.normalizeLevel(row.severity) === 'critical') current.suspiciousEvents += 1;
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.sourceIp, current);
    }
    return Array.from(map.entries()).map(([sourceIp, row]) => ({
      sourceIp,
      failedLogins: row.failedLogins,
      suspiciousEvents: row.suspiciousEvents,
      auditEvents: row.auditEvents,
      highestLevel: row.level,
      lastActivityAt: row.lastAt.toISOString(),
    }));
  }

  private buildPolicyRecurrenceRows(context: InternalContext) {
    const threshold = context.recurrenceThreshold;
    const rows: Array<{
      key: string;
      recurrenceType: 'actor' | 'ip' | 'action' | 'entity';
      occurrences: number;
      lastSeenAt: string;
      level: 'warning' | 'critical';
    }> = [];
    const aggregate = <T extends string>(
      type: 'actor' | 'ip' | 'action' | 'entity',
      items: Array<{ key: T; createdAt: Date }>,
    ) => {
      const map = new Map<T, { count: number; lastAt: Date }>();
      for (const item of items) {
        const current = map.get(item.key) || { count: 0, lastAt: item.createdAt };
        current.count += 1;
        if (item.createdAt > current.lastAt) current.lastAt = item.createdAt;
        map.set(item.key, current);
      }
      for (const [key, value] of map.entries()) {
        if (value.count < threshold) continue;
        rows.push({
          key,
          recurrenceType: type,
          occurrences: value.count,
          lastSeenAt: value.lastAt.toISOString(),
          level: value.count >= threshold * 2 ? 'critical' : 'warning',
        });
      }
    };
    aggregate(
      'actor',
      context.failedLogins.map((row) => ({ key: row.actorKey, createdAt: row.createdAt })),
    );
    aggregate(
      'ip',
      context.failedLogins
        .filter((row) => Boolean(row.sourceIp))
        .map((row) => ({ key: row.sourceIp as string, createdAt: row.createdAt })),
    );
    aggregate(
      'action',
      context.auditEvents.map((row) => ({ key: row.action, createdAt: row.createdAt })),
    );
    aggregate(
      'entity',
      context.auditEvents.map((row) => ({ key: row.entity, createdAt: row.createdAt })),
    );
    return rows;
  }

  private buildSuspiciousActorRows(context: InternalContext) {
    const map = new Map<string, { failedLogins: number; criticalEvents: number; lastAt: Date }>();
    for (const row of context.failedLogins) {
      const current = map.get(row.actorLabel) || {
        failedLogins: 0,
        criticalEvents: 0,
        lastAt: row.createdAt,
      };
      current.failedLogins += 1;
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.actorLabel, current);
    }
    for (const row of context.auditEvents) {
      if (this.normalizeLevel(row.severity) !== 'critical') continue;
      const current = map.get(row.actorLabel) || {
        failedLogins: 0,
        criticalEvents: 0,
        lastAt: row.createdAt,
      };
      current.criticalEvents += 1;
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.actorLabel, current);
    }
    return Array.from(map.entries())
      .filter(([, value]) => value.failedLogins >= 3 || value.criticalEvents > 0)
      .map(([key, value]) => ({
        key,
        followUpType: 'actor' as const,
        failedLogins: value.failedLogins,
        criticalEvents: value.criticalEvents,
        lastSeenAt: value.lastAt.toISOString(),
        level:
          value.criticalEvents > 0 || value.failedLogins >= 6
            ? ('critical' as const)
            : ('warning' as const),
      }));
  }

  private buildSuspiciousIpRows(context: InternalContext) {
    const map = new Map<string, { failedLogins: number; criticalEvents: number; lastAt: Date }>();
    for (const row of context.failedLogins) {
      if (!row.sourceIp) continue;
      const current = map.get(row.sourceIp) || {
        failedLogins: 0,
        criticalEvents: 0,
        lastAt: row.createdAt,
      };
      current.failedLogins += 1;
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.sourceIp, current);
    }
    for (const row of context.auditEvents) {
      if (!row.sourceIp || this.normalizeLevel(row.severity) !== 'critical') continue;
      const current = map.get(row.sourceIp) || {
        failedLogins: 0,
        criticalEvents: 0,
        lastAt: row.createdAt,
      };
      current.criticalEvents += 1;
      if (row.createdAt > current.lastAt) current.lastAt = row.createdAt;
      map.set(row.sourceIp, current);
    }
    return Array.from(map.entries())
      .filter(([, value]) => value.failedLogins >= 5 || value.criticalEvents > 0)
      .map(([key, value]) => ({
        key,
        followUpType: 'ip' as const,
        failedLogins: value.failedLogins,
        criticalEvents: value.criticalEvents,
        lastSeenAt: value.lastAt.toISOString(),
        level:
          value.criticalEvents > 0 || value.failedLogins >= 10
            ? ('critical' as const)
            : ('warning' as const),
      }));
  }
  private filterDetailsRows(rows: SecurityComplianceDetailRowEntity[], context: InternalContext) {
    return rows.filter((row) => {
      if (context.level && row.level !== context.level) return false;
      if (context.itemType && row.itemType !== context.itemType) return false;
      if (context.actor && !this.matchesText(row.actor || '', context.actor)) return false;
      if (context.sourceIp && !this.matchesText(row.sourceIp || '', context.sourceIp)) return false;
      if (context.category && !this.matchesText(row.category || '', context.category)) return false;
      if (
        context.action &&
        row.itemType === 'audit_activity' &&
        !this.matchesText(row.title, context.action)
      )
        return false;
      if (
        context.entity &&
        row.itemType === 'audit_activity' &&
        !this.matchesText(row.title, context.entity)
      )
        return false;
      if (context.actionableOnly && row.level === 'info') return false;
      return true;
    });
  }

  private sortDetailsRows(
    rows: SecurityComplianceDetailRowEntity[],
    sortBy: SecurityComplianceDetailsSortBy,
    sortOrder: SecurityComplianceDetailsSortOrder,
  ) {
    const direction = sortOrder === SecurityComplianceDetailsSortOrder.Asc ? 1 : -1;
    const severityRank: Record<string, number> = { info: 1, warning: 2, critical: 3 };
    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case SecurityComplianceDetailsSortBy.Severity:
          return ((severityRank[a.level] || 0) - (severityRank[b.level] || 0)) * direction;
        case SecurityComplianceDetailsSortBy.Category:
          return (a.category || '').localeCompare(b.category || '') * direction;
        case SecurityComplianceDetailsSortBy.ItemType:
          return a.itemType.localeCompare(b.itemType) * direction;
        case SecurityComplianceDetailsSortBy.CreatedAt:
        default:
          return (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()) * direction;
      }
    });
  }

  private paginate<T>(rows: T[], page: number, limit: number) {
    const total = rows.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);
    const start = (page - 1) * limit;
    return {
      rows: rows.slice(start, start + limit),
      pagination: { page, limit, total, totalPages },
    };
  }

  private buildAlerts(summary: SecurityComplianceSummaryEntity): SecurityComplianceAlertEntity[] {
    const alerts: SecurityComplianceAlertEntity[] = [];
    if (summary.failedLoginCount === 0 && summary.auditActivityCount === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_SECURITY_ACTIVITY',
        message: 'No matching security activity for selected filters.',
      });
      return alerts;
    }
    if (summary.failedLoginCount >= 50) {
      alerts.push({
        level: 'warning',
        code: 'FAILED_LOGIN_SPIKE',
        message: `Failed login attempts reached ${summary.failedLoginCount} in selected range.`,
      });
    }
    if (summary.lockedUsersCount >= 10) {
      alerts.push({
        level: 'warning',
        code: 'LOCKED_USERS_ELEVATED',
        message: `Locked users count is ${summary.lockedUsersCount}.`,
      });
    }
    if (summary.criticalAuditCount >= 5) {
      alerts.push({
        level: 'critical',
        code: 'CRITICAL_AUDIT_EVENTS',
        message: `${summary.criticalAuditCount} critical audit events require immediate review.`,
      });
    }
    return alerts;
  }

  private buildMetadata(
    context: InternalContext,
    reportKey: string,
  ): SecurityComplianceMetadataEntity {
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
    if (!effectiveSchoolId)
      throw new BadRequestException('School scope is required for security-compliance reports');
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');
    if (requestedSchoolId && !isElevated && requestedSchoolId !== currentSchoolId) {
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
    if (dateFrom > dateTo)
      throw new BadRequestException('dateFrom must be earlier than or equal to dateTo');
    const maxRangeDays = 180;
    const diffDays = Math.ceil((dateTo.getTime() - dateFrom.getTime()) / 86400000);
    if (diffDays > maxRangeDays)
      throw new BadRequestException(
        `Date range cannot exceed ${maxRangeDays} days for security reports`,
      );
    return { dateFrom, dateTo };
  }

  private bucketKey(date: Date, grain: SecurityComplianceTimeGrain): string {
    const current = new Date(date);
    if (grain === SecurityComplianceTimeGrain.Month)
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    if (grain === SecurityComplianceTimeGrain.Week)
      return this.startOfWeek(current).toISOString().slice(0, 10);
    return current.toISOString().slice(0, 10);
  }

  private bucketLabel(bucketKey: string, grain: SecurityComplianceTimeGrain): string {
    if (grain === SecurityComplianceTimeGrain.Month) return bucketKey;
    if (grain === SecurityComplianceTimeGrain.Week) return `Week of ${bucketKey}`;
    return bucketKey;
  }

  private priorityScore(row: SecurityComplianceDetailRowEntity): number {
    const levelScore = row.level === 'critical' ? 100 : row.level === 'warning' ? 60 : 10;
    const typeScore =
      row.itemType === 'locked_user'
        ? 25
        : row.itemType === 'suspicious_ip'
          ? 20
          : row.itemType === 'audit_activity'
            ? 15
            : 10;
    return levelScore + typeScore;
  }

  private normalizeLevel(raw?: string | null): 'info' | 'warning' | 'critical' {
    const value = (raw || 'info').toLowerCase();
    if (value === 'critical' || value === 'error' || value === 'high') return 'critical';
    if (value === 'warning' || value === 'medium') return 'warning';
    return 'info';
  }

  private maxLevel(
    first: 'info' | 'warning' | 'critical',
    second: 'info' | 'warning' | 'critical',
  ): 'info' | 'warning' | 'critical' {
    const rank: Record<'info' | 'warning' | 'critical', number> = {
      info: 1,
      warning: 2,
      critical: 3,
    };
    return rank[first] >= rank[second] ? first : second;
  }

  private matchesText(value: string, search?: string): boolean {
    if (!search) return true;
    return value.toLowerCase().includes(search.toLowerCase());
  }

  private matchesActorId(actorId: string, actor?: string | null): boolean {
    if (!actor) return false;
    if (actor === actorId) return true;
    return actor.toLowerCase().includes(actorId.toLowerCase());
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
