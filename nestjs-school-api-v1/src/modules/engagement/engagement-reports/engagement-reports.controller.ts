import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryEngagementOverviewDto } from './dto';
import {
  EngagementOverviewBreakdownResponseEntity,
  EngagementOverviewDetailsResponseEntity,
  EngagementOverviewResponseEntity,
  EngagementOverviewTrendResponseEntity,
} from './entities';
import { EngagementReportsService } from './engagement-reports.service';

@ApiTags('Engagement Reports')
@Controller('engagement-reports')
export class EngagementReportsController {
  constructor(
    @Inject(EngagementReportsService)
    private readonly service: EngagementReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get engagement operations overview summary' })
  @ApiResponse({ status: 200, type: EngagementOverviewResponseEntity })
  getOverview(
    @Query() query: QueryEngagementOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<EngagementOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get engagement operations trend' })
  @ApiResponse({ status: 200, type: EngagementOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryEngagementOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<EngagementOverviewTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get engagement operations breakdown by channel/type/audience' })
  @ApiResponse({ status: 200, type: EngagementOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryEngagementOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<EngagementOverviewBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get engagement actionable details' })
  @ApiResponse({ status: 200, type: EngagementOverviewDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QueryEngagementOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<EngagementOverviewDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }
}
