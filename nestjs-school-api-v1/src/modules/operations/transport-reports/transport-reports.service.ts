import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { AppLoggerService } from '../../../logger/logger.service';
import {
  QueryTransportOverviewDto,
  TransportIssueSortBy,
  TransportIssueSortOrder,
  TransportOverviewTimeGrain,
} from './dto';
import {
  TransportOverviewBreakdownEntity,
  TransportOverviewBreakdownResponseEntity,
  TransportActionQueueResponseEntity,
  TransportActionQueueRowEntity,
  TransportActionQueueSummaryEntity,
  TransportCapacityStressResponseEntity,
  TransportCapacityStressRowEntity,
  TransportCapacityStressSummaryEntity,
  TransportMissingAssignmentResponseEntity,
  TransportMissingAssignmentRowEntity,
  TransportMissingAssignmentSummaryEntity,
  TransportOperationalDetailResponseEntity,
  TransportPunctualityIncidentResponseEntity,
  TransportPunctualityIncidentRowEntity,
  TransportPunctualityIncidentSummaryEntity,
  TransportRouteReliabilityResponseEntity,
  TransportRouteReliabilityRowEntity,
  TransportRouteReliabilitySummaryEntity,
  TransportOverviewDetailsResponseEntity,
  TransportOverviewResponseEntity,
  TransportOverviewSummaryEntity,
  TransportOverviewTrendPointEntity,
  TransportOverviewTrendResponseEntity,
  TransportReportAlertEntity,
  TransportReportMetadataEntity,
  TransportOperationalIssueRowEntity,
} from './entities';

type BusItem = {
  id: string;
  busNumber: string;
  status: string | null;
  capacity: number;
  busDriverId: string | null;
};

type RouteItem = {
  id: string;
  name: string;
  isActive: boolean;
  busId: string | null;
};

type AssignmentItem = {
  id: string;
  studentId: string;
  busRouteId: string;
  pickupTime: string | null;
};

type CheckInItem = {
  id: string;
  studentId: string;
  busId: string;
  timestamp: Date;
  dateKey: string;
};

type TrendBucket = {
  checkIns: number;
  onTimeCheckIns: number;
  lateCheckIns: number;
};

type ReportContext = {
  schoolId: string;
  filtersApplied: Record<string, unknown>;
  timeGrain: TransportOverviewTimeGrain;
  sortBy: TransportIssueSortBy;
  sortOrder: TransportIssueSortOrder;
  page: number;
  limit: number;
  buses: BusItem[];
  routes: RouteItem[];
  assignments: AssignmentItem[];
  totalActiveStudents: number;
  checkIns: CheckInItem[];
  punctualityByCheckIn: Map<string, 'onTime' | 'late' | 'unknown'>;
  busDriverUserId?: string;
  capacityStressThreshold: number;
  lateRateThreshold: number;
};

@Injectable()
export class TransportReportsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly logger: AppLoggerService,
  ) {
    this.logger.setContext(TransportReportsService.name);
  }

  async getOverview(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportOverviewResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'transport-overview'),
      summary,
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewTrend(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportOverviewTrendResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'transport-overview-trend'),
      summary,
      trend: this.buildTrend(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewBreakdown(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportOverviewBreakdownResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);

    return {
      metadata: this.buildMetadata(context, 'transport-overview-breakdown'),
      summary,
      breakdown: this.buildBreakdown(context),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOverviewDetails(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportOverviewDetailsResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const issues = this.sortIssues(this.buildIssueRows(context), context.sortBy, context.sortOrder);

    const total = issues.length;
    const totalPages = total === 0 ? 0 : Math.ceil(total / context.limit);
    const start = (context.page - 1) * context.limit;

    return {
      metadata: this.buildMetadata(context, 'transport-overview-details'),
      summary,
      rows: issues.slice(start, start + context.limit),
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
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportActionQueueResponseEntity> {
    const context = await this.buildContext(
      { ...query, actionableOnly: true },
      user,
      currentSchoolId,
    );
    const summary = this.buildSummary(context);

    let rows = this.buildIssueRows(context).map((row) => ({
      ...row,
      priorityScore: this.resolveIssuePriority(row),
    }));
    if (query.severity) rows = rows.filter((row) => row.severity === query.severity);
    if (query.issueType) rows = rows.filter((row) => row.issueType === query.issueType);
    rows = rows.sort((a, b) => b.priorityScore - a.priorityScore);

    return {
      metadata: this.buildMetadata(context, 'transport-operational-action-queue'),
      summary: {
        totalActionItems: rows.length,
        criticalItems: rows.filter((row) => row.severity === 'critical').length,
        warningItems: rows.filter((row) => row.severity === 'warning').length,
      },
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getRouteReliability(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportRouteReliabilityResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildRouteReliabilityRows(context)
      .filter((row) => row.totalCheckIns > 0)
      .sort((a, b) => b.lateRate - a.lateRate);

    return {
      metadata: this.buildMetadata(context, 'transport-operational-route-reliability'),
      summary: {
        totalRoutesEvaluated: rows.length,
        criticalRoutes: rows.filter((row) => row.reliabilityStatus === 'critical').length,
        watchRoutes: rows.filter((row) => row.reliabilityStatus === 'watch').length,
      },
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getCapacityStress(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportCapacityStressResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildCapacityStressRows(context).sort(
      (a, b) => b.utilizationRate - a.utilizationRate,
    );

    return {
      metadata: this.buildMetadata(context, 'transport-operational-capacity-stress'),
      summary: {
        stressedRoutes: rows.length,
        nearLimitRoutes: rows.filter((row) => row.stressLevel === 'near_limit').length,
        overCapacityRoutes: rows.filter((row) => row.stressLevel === 'over_capacity').length,
      },
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getMissingAssignments(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportMissingAssignmentResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildMissingAssignmentRows(context);

    return {
      metadata: this.buildMetadata(context, 'transport-operational-missing-assignments'),
      summary: {
        totalRows: rows.length,
        unassignedStudents: Math.max(context.totalActiveStudents - context.assignments.length, 0),
      },
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getPunctualityIncidents(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportPunctualityIncidentResponseEntity> {
    const context = await this.buildContext(query, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const rows = this.buildPunctualityIncidentRows(context).sort((a, b) => b.lateRate - a.lateRate);

    return {
      metadata: this.buildMetadata(context, 'transport-operational-punctuality-incidents'),
      summary: {
        totalRows: rows.length,
        criticalRows: rows.filter((row) => row.severity === 'critical').length,
      },
      rows: this.paginateRows(rows, context.page, context.limit),
      pagination: this.buildPagination(rows.length, context.page, context.limit),
      alerts: this.buildAlerts(summary),
    };
  }

  async getOperationalDetail(
    routeId: string,
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<TransportOperationalDetailResponseEntity> {
    const context = await this.buildContext({ ...query, routeId }, user, currentSchoolId);
    const summary = this.buildSummary(context);
    const breakdown = this.buildBreakdown(context);
    const route = breakdown.byRoute.find((item) => item.routeId === routeId);
    if (!route) {
      throw new BadRequestException('Route not found in selected transport scope');
    }
    const bus = route.busId
      ? breakdown.byBus.find((item) => item.busId === route.busId) || null
      : null;
    const issues = this.buildIssueRows(context).filter(
      (issue) =>
        issue.entityId === route.routeId || (route.busId && issue.entityId === route.busId),
    );

    return {
      metadata: this.buildMetadata(context, 'transport-operational-route-detail'),
      summary,
      detail: {
        route,
        bus,
        issues,
      },
      alerts: this.buildAlerts(summary),
    };
  }

  private async buildContext(
    query: QueryTransportOverviewDto,
    user: any,
    currentSchoolId?: string,
  ): Promise<ReportContext> {
    const schoolId = this.resolveSchoolScope(query.schoolId, user, currentSchoolId);
    const transportScope = this.resolveTransportRoleScope(user);
    const { dateFrom, dateTo } = this.resolveDateRange(query);
    const scopedBusId = transportScope.busDriverUserId
      ? query.busId || transportScope.busId
      : query.busId;

    const buses = await this.prisma.buses.findMany({
      where: {
        schoolId,
        isDeleted: false,
        ...(scopedBusId ? { id: scopedBusId } : {}),
        ...(transportScope.busDriverUserId ? { busDriverId: transportScope.busDriverUserId } : {}),
        ...(query.status ? { status: query.status } : {}),
      },
      select: {
        id: true,
        busNumber: true,
        status: true,
        capacity: true,
        busDriverId: true,
      },
      orderBy: { busNumber: 'asc' },
    });
    const driverBusIds = transportScope.busDriverUserId ? buses.map((bus) => bus.id) : [];

    const routes = await this.prisma.busRoutes.findMany({
      where: {
        schoolId,
        isDeleted: false,
        ...(query.routeId ? { id: query.routeId } : {}),
        ...(scopedBusId ? { busId: scopedBusId } : {}),
        ...(transportScope.busDriverUserId && !scopedBusId
          ? {
              busId: {
                in: driverBusIds.length ? driverBusIds : ['00000000-0000-0000-0000-000000000000'],
              },
            }
          : {}),
        ...(query.status ? { isActive: query.status.toLowerCase() === 'active' } : {}),
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        busId: true,
      },
      orderBy: { name: 'asc' },
    });

    const routeIds = routes.map((r) => r.id);
    const busIds = Array.from(
      new Set([...buses.map((b) => b.id), ...routes.map((r) => r.busId).filter(Boolean)]),
    ) as string[];

    const assignments = routeIds.length
      ? await this.prisma.studentBusRoutes.findMany({
          where: {
            schoolId,
            isDeleted: false,
            busRouteId: { in: routeIds },
          },
          select: {
            id: true,
            studentId: true,
            busRouteId: true,
            pickupTime: true,
          },
        })
      : [];

    const totalActiveStudents = await this.prisma.students.count({
      where: {
        schoolId,
        isDeleted: false,
      },
    });

    const checkInAttendance = busIds.length
      ? await this.prisma.attendance.findMany({
          where: {
            schoolId,
            isDeleted: false,
            eventType: 'CheckIn',
            locationType: 'Bus',
            locationId: { in: busIds },
            timestamp: {
              gte: dateFrom,
              lte: dateTo,
            },
          },
          select: {
            id: true,
            studentId: true,
            locationId: true,
            timestamp: true,
          },
          orderBy: { timestamp: 'asc' },
        })
      : [];

    const routeById = new Map(routes.map((r) => [r.id, r]));
    const assignmentsByStudent = new Map<string, AssignmentItem[]>();
    for (const assignment of assignments) {
      if (!assignment.studentId || !assignment.busRouteId) continue;
      const list = assignmentsByStudent.get(assignment.studentId) ?? [];
      list.push({
        id: assignment.id,
        studentId: assignment.studentId,
        busRouteId: assignment.busRouteId,
        pickupTime: assignment.pickupTime,
      });
      assignmentsByStudent.set(assignment.studentId, list);
    }

    const normalizedCheckIns: CheckInItem[] = [];
    const punctualityByCheckIn = new Map<string, 'onTime' | 'late' | 'unknown'>();

    for (const row of checkInAttendance) {
      if (!row.locationId) continue;

      const checkIn: CheckInItem = {
        id: row.id,
        studentId: row.studentId,
        busId: row.locationId,
        timestamp: row.timestamp,
        dateKey: row.timestamp.toISOString().slice(0, 10),
      };
      normalizedCheckIns.push(checkIn);

      const candidateAssignments = assignmentsByStudent.get(row.studentId) ?? [];
      const matching = candidateAssignments.find((item) => {
        const route = routeById.get(item.busRouteId);
        return route?.busId === row.locationId;
      });

      if (!matching?.pickupTime) {
        punctualityByCheckIn.set(row.id, 'unknown');
        continue;
      }

      const pickup = this.parseTimeForDate(matching.pickupTime, row.timestamp);
      if (!pickup) {
        punctualityByCheckIn.set(row.id, 'unknown');
        continue;
      }

      const diffMinutes = (row.timestamp.getTime() - pickup.getTime()) / 60_000;
      punctualityByCheckIn.set(row.id, diffMinutes <= 10 ? 'onTime' : 'late');
    }

    return {
      schoolId,
      filtersApplied: {
        ...query,
        busId: scopedBusId || query.busId,
        dateFrom: dateFrom.toISOString().slice(0, 10),
        dateTo: dateTo.toISOString().slice(0, 10),
      },
      timeGrain: query.timeGrain ?? TransportOverviewTimeGrain.Day,
      sortBy: query.sortBy ?? TransportIssueSortBy.Severity,
      sortOrder: query.sortOrder ?? TransportIssueSortOrder.Desc,
      page: query.page ?? 1,
      limit: query.limit ?? 20,
      buses: buses.map((b) => ({
        id: b.id,
        busNumber: b.busNumber,
        status: b.status ?? null,
        capacity: b.capacity ?? 0,
        busDriverId: b.busDriverId ?? null,
      })),
      routes: routes.map((r) => ({
        id: r.id,
        name: r.name,
        isActive: r.isActive,
        busId: r.busId ?? null,
      })),
      assignments: assignments
        .filter((item) => item.studentId && item.busRouteId)
        .map((item) => ({
          id: item.id,
          studentId: item.studentId as string,
          busRouteId: item.busRouteId as string,
          pickupTime: item.pickupTime,
        })),
      totalActiveStudents,
      checkIns: normalizedCheckIns,
      punctualityByCheckIn,
      busDriverUserId: transportScope.busDriverUserId,
      capacityStressThreshold: query.capacityStressThreshold ?? 90,
      lateRateThreshold: query.lateRateThreshold ?? 20,
    };
  }

  private buildSummary(context: ReportContext): TransportOverviewSummaryEntity {
    const totalBuses = context.buses.length;
    const activeBuses = context.buses.filter(
      (b) => (b.status || '').toLowerCase() === 'active',
    ).length;
    const inactiveOrMaintenanceBuses = Math.max(totalBuses - activeBuses, 0);

    const totalRoutes = context.routes.length;
    const activeRoutes = context.routes.filter((r) => r.isActive).length;
    const routesWithBus = context.routes.filter((r) => Boolean(r.busId)).length;
    const routesWithoutBus = Math.max(totalRoutes - routesWithBus, 0);

    const totalAssignedStudents = context.assignments.length;
    const studentsWithoutTransport = Math.max(
      context.totalActiveStudents - totalAssignedStudents,
      0,
    );
    const assignmentCoverageRate =
      context.totalActiveStudents === 0
        ? 0
        : this.toPercent((totalAssignedStudents / context.totalActiveStudents) * 100);

    const totalBusCapacity = context.buses.reduce((sum, bus) => sum + Math.max(bus.capacity, 0), 0);
    const capacityUtilizationRate =
      totalBusCapacity === 0 ? 0 : this.toPercent((totalAssignedStudents / totalBusCapacity) * 100);

    const totalCheckIns = context.checkIns.length;
    const onTimeCheckIns = context.checkIns.filter(
      (item) => context.punctualityByCheckIn.get(item.id) === 'onTime',
    ).length;
    const lateCheckIns = context.checkIns.filter(
      (item) => context.punctualityByCheckIn.get(item.id) === 'late',
    ).length;
    const evaluated = onTimeCheckIns + lateCheckIns;
    const punctualityRate =
      evaluated === 0 ? 0 : this.toPercent((onTimeCheckIns / evaluated) * 100);

    const unresolvedOperationalIssues = this.buildIssueRows(context).length;

    return {
      totalBuses,
      activeBuses,
      inactiveOrMaintenanceBuses,
      totalRoutes,
      activeRoutes,
      routesWithBus,
      routesWithoutBus,
      totalAssignedStudents,
      studentsWithoutTransport,
      assignmentCoverageRate,
      totalBusCapacity,
      capacityUtilizationRate,
      totalCheckIns,
      onTimeCheckIns,
      lateCheckIns,
      punctualityRate,
      unresolvedOperationalIssues,
    };
  }

  private buildTrend(context: ReportContext): TransportOverviewTrendPointEntity[] {
    const buckets = new Map<string, TrendBucket>();

    for (const row of context.checkIns) {
      const key = this.getBucketKey(row.timestamp, context.timeGrain);
      const bucket = buckets.get(key) ?? { checkIns: 0, onTimeCheckIns: 0, lateCheckIns: 0 };
      bucket.checkIns += 1;

      const punctuality = context.punctualityByCheckIn.get(row.id);
      if (punctuality === 'onTime') bucket.onTimeCheckIns += 1;
      if (punctuality === 'late') bucket.lateCheckIns += 1;

      buckets.set(key, bucket);
    }

    return Array.from(buckets.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([bucketKey, bucket]) => {
        const evaluated = bucket.onTimeCheckIns + bucket.lateCheckIns;
        const punctualityRate =
          evaluated === 0 ? 0 : this.toPercent((bucket.onTimeCheckIns / evaluated) * 100);

        return {
          bucketKey,
          label: this.getBucketLabel(bucketKey, context.timeGrain),
          checkIns: bucket.checkIns,
          onTimeCheckIns: bucket.onTimeCheckIns,
          lateCheckIns: bucket.lateCheckIns,
          punctualityRate,
        };
      });
  }

  private buildBreakdown(context: ReportContext): TransportOverviewBreakdownEntity {
    const busById = new Map(context.buses.map((bus) => [bus.id, bus]));
    const routeById = new Map(context.routes.map((route) => [route.id, route]));

    const assignedByRoute = new Map<string, number>();
    const assignedByBus = new Map<string, number>();

    for (const assignment of context.assignments) {
      assignedByRoute.set(
        assignment.busRouteId,
        (assignedByRoute.get(assignment.busRouteId) || 0) + 1,
      );

      const route = routeById.get(assignment.busRouteId);
      if (route?.busId) {
        assignedByBus.set(route.busId, (assignedByBus.get(route.busId) || 0) + 1);
      }
    }

    const checkInsByBus = new Map<string, number>();
    const lateByBus = new Map<string, number>();

    for (const checkIn of context.checkIns) {
      checkInsByBus.set(checkIn.busId, (checkInsByBus.get(checkIn.busId) || 0) + 1);
      if (context.punctualityByCheckIn.get(checkIn.id) === 'late') {
        lateByBus.set(checkIn.busId, (lateByBus.get(checkIn.busId) || 0) + 1);
      }
    }

    const byRoute = context.routes.map((route) => {
      const bus = route.busId ? busById.get(route.busId) : null;
      const assignedStudents = assignedByRoute.get(route.id) || 0;
      const busCapacity = bus?.capacity || 0;
      const utilizationRate =
        busCapacity === 0 ? 0 : this.toPercent((assignedStudents / busCapacity) * 100);

      const routeBusId = route.busId || '';
      const checkIns = routeBusId ? checkInsByBus.get(routeBusId) || 0 : 0;
      const lateCheckIns = routeBusId ? lateByBus.get(routeBusId) || 0 : 0;
      const punctualityRate =
        checkIns === 0 ? 0 : this.toPercent(((checkIns - lateCheckIns) / checkIns) * 100);

      let operationalStatus: 'ready' | 'warning' | 'critical' = 'ready';
      if (!route.busId || (busCapacity > 0 && utilizationRate > 100))
        operationalStatus = 'critical';
      else if (lateCheckIns > 0 && punctualityRate < 80) operationalStatus = 'warning';

      return {
        routeId: route.id,
        routeName: route.name,
        busId: route.busId,
        busNumber: bus?.busNumber || null,
        assignedStudents,
        busCapacity,
        utilizationRate,
        checkIns,
        lateCheckIns,
        punctualityRate,
        operationalStatus,
      };
    });

    const byBus = context.buses.map((bus) => {
      const assignedStudents = assignedByBus.get(bus.id) || 0;
      const capacity = bus.capacity || 0;
      const utilizationRate =
        capacity === 0 ? 0 : this.toPercent((assignedStudents / capacity) * 100);

      const checkIns = checkInsByBus.get(bus.id) || 0;
      const lateCheckIns = lateByBus.get(bus.id) || 0;
      const punctualityRate =
        checkIns === 0 ? 0 : this.toPercent(((checkIns - lateCheckIns) / checkIns) * 100);

      let operationalStatus: 'ready' | 'warning' | 'critical' = 'ready';
      if (!bus.busDriverId || (capacity > 0 && utilizationRate > 100))
        operationalStatus = 'critical';
      else if (lateCheckIns > 0 && punctualityRate < 80) operationalStatus = 'warning';

      return {
        busId: bus.id,
        busNumber: bus.busNumber,
        status: bus.status,
        assignedStudents,
        capacity,
        utilizationRate,
        checkIns,
        lateCheckIns,
        punctualityRate,
        operationalStatus,
      };
    });

    return {
      byRoute: byRoute.sort((a, b) => b.assignedStudents - a.assignedStudents),
      byBus: byBus.sort((a, b) => b.assignedStudents - a.assignedStudents),
    };
  }

  private buildIssueRows(context: ReportContext): TransportOperationalIssueRowEntity[] {
    const rows: TransportOperationalIssueRowEntity[] = [];

    const busById = new Map(context.buses.map((bus) => [bus.id, bus]));
    const routeById = new Map(context.routes.map((route) => [route.id, route]));

    const assignedByRoute = new Map<string, number>();
    for (const assignment of context.assignments) {
      assignedByRoute.set(
        assignment.busRouteId,
        (assignedByRoute.get(assignment.busRouteId) || 0) + 1,
      );
    }

    for (const route of context.routes) {
      if (!route.busId) {
        rows.push({
          issueType: 'ROUTE_WITHOUT_BUS',
          severity: 'critical',
          entityId: route.id,
          entityName: route.name,
          metricValue: 1,
          message: `Route ${route.name} has no bus assigned.`,
        });
      }
    }

    for (const bus of context.buses) {
      if (!bus.busDriverId) {
        rows.push({
          issueType: 'BUS_WITHOUT_DRIVER',
          severity: 'warning',
          entityId: bus.id,
          entityName: bus.busNumber,
          metricValue: 1,
          message: `Bus ${bus.busNumber} has no assigned driver.`,
        });
      }
    }

    for (const route of context.routes) {
      if (!route.busId) continue;
      const bus = busById.get(route.busId);
      if (!bus || bus.capacity <= 0) continue;

      const assigned = assignedByRoute.get(route.id) || 0;
      if (assigned > bus.capacity) {
        rows.push({
          issueType: 'ROUTE_OVER_CAPACITY',
          severity: 'critical',
          entityId: route.id,
          entityName: route.name,
          metricValue: assigned - bus.capacity,
          message: `Route ${route.name} exceeds capacity by ${assigned - bus.capacity} students.`,
        });
      }
    }

    const lateByRoute = new Map<string, { late: number; total: number }>();
    const assignmentsByStudent = new Map<string, AssignmentItem[]>();
    for (const assignment of context.assignments) {
      const list = assignmentsByStudent.get(assignment.studentId) ?? [];
      list.push(assignment);
      assignmentsByStudent.set(assignment.studentId, list);
    }

    for (const checkIn of context.checkIns) {
      const routeAssignment = (assignmentsByStudent.get(checkIn.studentId) || []).find((a) => {
        const route = routeById.get(a.busRouteId);
        return route?.busId === checkIn.busId;
      });
      if (!routeAssignment) continue;

      const stat = lateByRoute.get(routeAssignment.busRouteId) || { late: 0, total: 0 };
      stat.total += 1;
      if (context.punctualityByCheckIn.get(checkIn.id) === 'late') stat.late += 1;
      lateByRoute.set(routeAssignment.busRouteId, stat);
    }

    for (const [routeId, stat] of lateByRoute.entries()) {
      if (stat.total < 5) continue;
      const lateRate = (stat.late / stat.total) * 100;
      if (lateRate >= 20) {
        const route = routeById.get(routeId);
        rows.push({
          issueType: 'HIGH_LATE_RATE',
          severity: lateRate >= 35 ? 'critical' : 'warning',
          entityId: routeId,
          entityName: route?.name || routeId,
          metricValue: this.toPercent(lateRate),
          message: `Route ${route?.name || routeId} has a late check-in rate of ${lateRate.toFixed(1)}%.`,
        });
      }
    }

    const unassigned = Math.max(context.totalActiveStudents - context.assignments.length, 0);
    if (unassigned > 0) {
      rows.push({
        issueType: 'UNASSIGNED_STUDENTS',
        severity: unassigned > 20 ? 'critical' : 'warning',
        entityId: context.schoolId,
        entityName: 'School Transport Scope',
        metricValue: unassigned,
        message: `${unassigned} active students are not assigned to any transport route.`,
      });
    }

    return rows;
  }

  private sortIssues(
    rows: TransportOperationalIssueRowEntity[],
    sortBy: TransportIssueSortBy,
    sortOrder: TransportIssueSortOrder,
  ): TransportOperationalIssueRowEntity[] {
    const direction = sortOrder === TransportIssueSortOrder.Asc ? 1 : -1;
    const severityRank: Record<'warning' | 'critical', number> = {
      critical: 2,
      warning: 1,
    };

    return [...rows].sort((a, b) => {
      switch (sortBy) {
        case TransportIssueSortBy.IssueType:
          return a.issueType.localeCompare(b.issueType) * direction;
        case TransportIssueSortBy.EntityName:
          return a.entityName.localeCompare(b.entityName) * direction;
        case TransportIssueSortBy.metricValue:
          return (a.metricValue - b.metricValue) * direction;
        case TransportIssueSortBy.Severity:
        default:
          return (severityRank[a.severity] - severityRank[b.severity]) * direction;
      }
    });
  }

  private buildRouteReliabilityRows(context: ReportContext): TransportRouteReliabilityRowEntity[] {
    const routeById = new Map(context.routes.map((route) => [route.id, route]));
    const routeNameById = new Map(context.routes.map((route) => [route.id, route.name]));
    const busById = new Map(context.buses.map((bus) => [bus.id, bus]));
    const assignmentsByStudent = new Map<string, AssignmentItem[]>();
    for (const assignment of context.assignments) {
      const list = assignmentsByStudent.get(assignment.studentId) ?? [];
      list.push(assignment);
      assignmentsByStudent.set(assignment.studentId, list);
    }

    const stats = new Map<string, { total: number; late: number }>();
    for (const checkIn of context.checkIns) {
      const matching = (assignmentsByStudent.get(checkIn.studentId) || []).find((a) => {
        const route = routeById.get(a.busRouteId);
        return route?.busId === checkIn.busId;
      });
      if (!matching) continue;
      const stat = stats.get(matching.busRouteId) ?? { total: 0, late: 0 };
      stat.total += 1;
      if (context.punctualityByCheckIn.get(checkIn.id) === 'late') {
        stat.late += 1;
      }
      stats.set(matching.busRouteId, stat);
    }

    return context.routes.map((route) => {
      const stat = stats.get(route.id) ?? { total: 0, late: 0 };
      const lateRate = stat.total === 0 ? 0 : this.toPercent((stat.late / stat.total) * 100);
      const punctualityRate =
        stat.total === 0 ? 0 : this.toPercent(((stat.total - stat.late) / stat.total) * 100);
      const reliabilityStatus: 'stable' | 'watch' | 'critical' =
        lateRate >= context.lateRateThreshold * 1.5
          ? 'critical'
          : lateRate >= context.lateRateThreshold
            ? 'watch'
            : 'stable';

      return {
        routeId: route.id,
        routeName: routeNameById.get(route.id) || route.id,
        busId: route.busId || null,
        busNumber: route.busId ? busById.get(route.busId)?.busNumber || null : null,
        totalCheckIns: stat.total,
        lateCheckIns: stat.late,
        lateRate,
        punctualityRate,
        reliabilityStatus,
      };
    });
  }

  private buildCapacityStressRows(context: ReportContext): TransportCapacityStressRowEntity[] {
    const routeById = new Map(context.routes.map((route) => [route.id, route]));
    const busById = new Map(context.buses.map((bus) => [bus.id, bus]));
    const assignedByRoute = new Map<string, number>();
    for (const assignment of context.assignments) {
      assignedByRoute.set(
        assignment.busRouteId,
        (assignedByRoute.get(assignment.busRouteId) || 0) + 1,
      );
    }

    const rows: TransportCapacityStressRowEntity[] = [];
    for (const [routeId, count] of assignedByRoute.entries()) {
      const route = routeById.get(routeId);
      if (!route?.busId) continue;
      const bus = busById.get(route.busId);
      const capacity = bus?.capacity || 0;
      if (capacity <= 0) continue;
      const utilizationRate = this.toPercent((count / capacity) * 100);
      if (utilizationRate < context.capacityStressThreshold) continue;
      rows.push({
        routeId,
        routeName: route.name,
        busId: route.busId,
        busNumber: bus?.busNumber || null,
        assignedStudents: count,
        capacity,
        utilizationRate,
        stressLevel: utilizationRate > 100 ? 'over_capacity' : 'near_limit',
      });
    }
    return rows;
  }

  private buildMissingAssignmentRows(
    context: ReportContext,
  ): TransportMissingAssignmentRowEntity[] {
    const rows: TransportMissingAssignmentRowEntity[] = [];
    const unassigned = Math.max(context.totalActiveStudents - context.assignments.length, 0);
    if (unassigned > 0) {
      rows.push({
        issueType: 'UNASSIGNED_STUDENTS',
        entityId: context.schoolId,
        entityName: 'School Transport Scope',
        affectedCount: unassigned,
        message: `${unassigned} active students are not assigned to any route.`,
      });
    }

    for (const route of context.routes) {
      if (route.busId) continue;
      rows.push({
        issueType: 'ROUTE_WITHOUT_BUS',
        entityId: route.id,
        entityName: route.name,
        affectedCount: 1,
        message: `Route ${route.name} has no assigned bus.`,
      });
    }

    for (const bus of context.buses) {
      if (bus.busDriverId) continue;
      rows.push({
        issueType: 'BUS_WITHOUT_DRIVER',
        entityId: bus.id,
        entityName: bus.busNumber,
        affectedCount: 1,
        message: `Bus ${bus.busNumber} has no assigned driver.`,
      });
    }
    return rows;
  }

  private buildPunctualityIncidentRows(
    context: ReportContext,
  ): TransportPunctualityIncidentRowEntity[] {
    return this.buildRouteReliabilityRows(context)
      .filter((row) => row.totalCheckIns >= 5 && row.lateRate >= context.lateRateThreshold)
      .map((row) => ({
        routeId: row.routeId,
        routeName: row.routeName,
        busNumber: row.busNumber,
        lateRate: row.lateRate,
        checkIns: row.totalCheckIns,
        lateCheckIns: row.lateCheckIns,
        severity: row.lateRate >= context.lateRateThreshold * 1.5 ? 'critical' : 'warning',
      }));
  }

  private resolveIssuePriority(row: TransportOperationalIssueRowEntity): number {
    const severityBase = row.severity === 'critical' ? 100 : 50;
    return severityBase + Math.min(row.metricValue, 100);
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

  private buildAlerts(summary: TransportOverviewSummaryEntity): TransportReportAlertEntity[] {
    const alerts: TransportReportAlertEntity[] = [];

    if (summary.totalRoutes === 0) {
      alerts.push({
        level: 'info',
        code: 'NO_TRANSPORT_ROUTES',
        message: 'No transport routes matched the selected filters.',
      });
      return alerts;
    }

    if (summary.assignmentCoverageRate < 60) {
      alerts.push({
        level: summary.assignmentCoverageRate < 40 ? 'critical' : 'warning',
        code: 'LOW_ASSIGNMENT_COVERAGE',
        message: `Student assignment coverage is ${summary.assignmentCoverageRate.toFixed(1)}%.`,
      });
    }

    if (summary.punctualityRate > 0 && summary.punctualityRate < 80) {
      alerts.push({
        level: summary.punctualityRate < 65 ? 'critical' : 'warning',
        code: 'LOW_PUNCTUALITY',
        message: `Trip punctuality is ${summary.punctualityRate.toFixed(1)}%.`,
      });
    }

    if (summary.routesWithoutBus > 0) {
      alerts.push({
        level: summary.routesWithoutBus > 2 ? 'critical' : 'warning',
        code: 'ROUTES_WITHOUT_BUS',
        message: `${summary.routesWithoutBus} routes have no bus assignment.`,
      });
    }

    if (summary.unresolvedOperationalIssues > 0) {
      alerts.push({
        level: summary.unresolvedOperationalIssues > 10 ? 'critical' : 'warning',
        code: 'UNRESOLVED_TRANSPORT_ISSUES',
        message: `${summary.unresolvedOperationalIssues} operational issues require action.`,
      });
    }

    return alerts;
  }

  private buildMetadata(context: ReportContext, reportKey: string): TransportReportMetadataEntity {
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
      throw new BadRequestException('School scope is required for transport reports');
    }

    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isElevated = roles.includes('Superadmin') || roles.includes('ITSupport');

    if (requestedSchoolId && !isElevated && effectiveSchoolId !== currentSchoolId) {
      throw new ForbiddenException('You do not have access to override school scope');
    }

    return effectiveSchoolId;
  }

  private resolveTransportRoleScope(user: any): { busDriverUserId?: string; busId?: string } {
    const roles = Array.isArray(user?.roles) ? user.roles : [];
    const isBusDriver = roles.includes('BusDriver');
    if (!isBusDriver) {
      return {};
    }

    const userId = user?.id || user?.sub;
    if (!userId) {
      throw new ForbiddenException('Bus driver context is invalid');
    }

    return {
      busDriverUserId: userId,
    };
  }

  private resolveDateRange(query: QueryTransportOverviewDto): { dateFrom: Date; dateTo: Date } {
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
        `Date range cannot exceed ${maxRangeDays} days for transport reports`,
      );
    }

    return { dateFrom, dateTo };
  }

  private parseTimeForDate(timeValue: string, baseDate: Date): Date | null {
    const match = /^(\d{1,2}):(\d{2})$/.exec(timeValue.trim());
    if (!match) return null;

    const hour = Number(match[1]);
    const minute = Number(match[2]);
    if (hour < 0 || hour > 23 || minute < 0 || minute > 59) return null;

    return new Date(
      Date.UTC(
        baseDate.getUTCFullYear(),
        baseDate.getUTCMonth(),
        baseDate.getUTCDate(),
        hour,
        minute,
        0,
        0,
      ),
    );
  }

  private getBucketKey(date: Date, grain: TransportOverviewTimeGrain): string {
    const current = new Date(date);

    if (grain === TransportOverviewTimeGrain.Month) {
      return `${current.getUTCFullYear()}-${String(current.getUTCMonth() + 1).padStart(2, '0')}`;
    }

    if (grain === TransportOverviewTimeGrain.Week) {
      const start = this.startOfWeek(current);
      return start.toISOString().slice(0, 10);
    }

    return current.toISOString().slice(0, 10);
  }

  private getBucketLabel(bucketKey: string, grain: TransportOverviewTimeGrain): string {
    if (grain === TransportOverviewTimeGrain.Month) return bucketKey;
    if (grain === TransportOverviewTimeGrain.Week) return `Week of ${bucketKey}`;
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
