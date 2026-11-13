import { Controller, Get, Inject, Param, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryTransportOverviewDto } from './dto';
import {
  TransportActionQueueResponseEntity,
  TransportCapacityStressResponseEntity,
  TransportMissingAssignmentResponseEntity,
  TransportOperationalDetailResponseEntity,
  TransportOverviewBreakdownResponseEntity,
  TransportOverviewDetailsResponseEntity,
  TransportOverviewResponseEntity,
  TransportOverviewTrendResponseEntity,
  TransportPunctualityIncidentResponseEntity,
  TransportRouteReliabilityResponseEntity,
} from './entities';
import { TransportReportsService } from './transport-reports.service';

@ApiTags('Transport Reports')
@Controller('transport-reports')
export class TransportReportsController {
  constructor(
    @Inject(TransportReportsService)
    private readonly service: TransportReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get transport operations overview summary' })
  @ApiResponse({ status: 200, type: TransportOverviewResponseEntity })
  getOverview(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get transport operations overview trend' })
  @ApiResponse({ status: 200, type: TransportOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportOverviewTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get transport operations breakdown by route/bus' })
  @ApiResponse({ status: 200, type: TransportOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportOverviewBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get transport operations actionable issue rows' })
  @ApiResponse({ status: 200, type: TransportOverviewDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportOverviewDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }

  @Get('operational/action-queue')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get dispatcher/admin action queue' })
  @ApiResponse({ status: 200, type: TransportActionQueueResponseEntity })
  getActionQueue(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportActionQueueResponseEntity> {
    return this.service.getActionQueue(query, user, schoolId);
  }

  @Get('operational/route-reliability')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get route reliability follow-up' })
  @ApiResponse({ status: 200, type: TransportRouteReliabilityResponseEntity })
  getRouteReliability(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportRouteReliabilityResponseEntity> {
    return this.service.getRouteReliability(query, user, schoolId);
  }

  @Get('operational/capacity-stress')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get capacity stress/overloaded routes' })
  @ApiResponse({ status: 200, type: TransportCapacityStressResponseEntity })
  getCapacityStress(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportCapacityStressResponseEntity> {
    return this.service.getCapacityStress(query, user, schoolId);
  }

  @Get('operational/missing-assignments')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get missing assignment follow-up list' })
  @ApiResponse({ status: 200, type: TransportMissingAssignmentResponseEntity })
  getMissingAssignments(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportMissingAssignmentResponseEntity> {
    return this.service.getMissingAssignments(query, user, schoolId);
  }

  @Get('operational/punctuality-incidents')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get incident/punctuality operational drilldown' })
  @ApiResponse({ status: 200, type: TransportPunctualityIncidentResponseEntity })
  getPunctualityIncidents(
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportPunctualityIncidentResponseEntity> {
    return this.service.getPunctualityIncidents(query, user, schoolId);
  }

  @Get('operational/routes/:routeId')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'BusDriver'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get role-scoped route operational detail view' })
  @ApiResponse({ status: 200, type: TransportOperationalDetailResponseEntity })
  getOperationalDetail(
    @Param('routeId') routeId: string,
    @Query() query: QueryTransportOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<TransportOperationalDetailResponseEntity> {
    return this.service.getOperationalDetail(routeId, query, user, schoolId);
  }
}
