import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryFinanceOverviewDto } from './dto';
import {
  FinanceAgingResponseEntity,
  FinanceAgingTrendResponseEntity,
  FinanceBreakdownResponseEntity,
  FinanceImpactSummaryResponseEntity,
  FinanceLifecycleTrendResponseEntity,
  FinanceOperationsResponseEntity,
  FinanceOverdueFollowUpResponseEntity,
  FinanceOverdueSnapshotResponseEntity,
  FinanceOverviewResponseEntity,
  FinanceTrendResponseEntity,
} from './entities';
import { FinanceReportsService } from './finance-reports.service';

@ApiTags('Finance Reports')
@Controller('finance-reports')
export class FinanceReportsController {
  constructor(
    @Inject(FinanceReportsService)
    private readonly service: FinanceReportsService,
  ) {}

  @Get('overview')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get finance overview KPIs' })
  @ApiResponse({ status: 200, type: FinanceOverviewResponseEntity })
  getOverview(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get collections trend (gross/net)' })
  @ApiResponse({ status: 200, type: FinanceTrendResponseEntity })
  getTrend(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceTrendResponseEntity> {
    return this.service.getTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get payment method breakdown' })
  @ApiResponse({ status: 200, type: FinanceBreakdownResponseEntity })
  getBreakdown(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceBreakdownResponseEntity> {
    return this.service.getBreakdown(query, user, schoolId);
  }

  @Get('overview/overdue')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get overdue snapshot rows' })
  @ApiResponse({ status: 200, type: FinanceOverdueSnapshotResponseEntity })
  getOverdueSnapshot(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceOverdueSnapshotResponseEntity> {
    return this.service.getOverdueSnapshot(query, user, schoolId);
  }

  @Get('receivables/aging')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get AR aging buckets' })
  @ApiResponse({ status: 200, type: FinanceAgingResponseEntity })
  getAgingBuckets(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceAgingResponseEntity> {
    return this.service.getAgingBuckets(query, user, schoolId);
  }

  @Get('receivables/aging-trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get AR aging trend' })
  @ApiResponse({ status: 200, type: FinanceAgingTrendResponseEntity })
  getAgingTrend(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceAgingTrendResponseEntity> {
    return this.service.getAgingTrend(query, user, schoolId);
  }

  @Get('receivables/follow-up')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get overdue follow-up queue by severity/age bucket' })
  @ApiResponse({ status: 200, type: FinanceOverdueFollowUpResponseEntity })
  getOverdueFollowUp(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceOverdueFollowUpResponseEntity> {
    return this.service.getOverdueFollowUp(query, user, schoolId);
  }

  @Get('lifecycle/trend')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get invoice lifecycle movement trend' })
  @ApiResponse({ status: 200, type: FinanceLifecycleTrendResponseEntity })
  getLifecycleTrend(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceLifecycleTrendResponseEntity> {
    return this.service.getLifecycleTrend(query, user, schoolId);
  }

  @Get('impact/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get reversal/adjustment/waiver impact summary' })
  @ApiResponse({ status: 200, type: FinanceImpactSummaryResponseEntity })
  getImpactSummary(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceImpactSummaryResponseEntity> {
    return this.service.getImpactSummary(query, user, schoolId);
  }

  @Get('operations/performance')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Accountant', 'Manager', 'Auditor'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get finance operations performance (day-close/cashier/method)' })
  @ApiResponse({ status: 200, type: FinanceOperationsResponseEntity })
  getOperationsPerformance(
    @Query() query: QueryFinanceOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<FinanceOperationsResponseEntity> {
    return this.service.getOperationsPerformance(query, user, schoolId);
  }
}
