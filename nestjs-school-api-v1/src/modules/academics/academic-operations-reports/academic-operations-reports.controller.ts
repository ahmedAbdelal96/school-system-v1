import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryAcademicOperationsOverviewDto } from './dto';
import {
  AcademicOperationsOverviewBreakdownResponseEntity,
  AcademicOperationsOverviewDetailsResponseEntity,
  AcademicOperationsOverviewResponseEntity,
  AcademicOperationsOverviewTrendResponseEntity,
} from './entities';
import { AcademicOperationsReportsService } from './academic-operations-reports.service';

@ApiTags('Academic Operations Reports')
@Controller('academic-operations-reports')
export class AcademicOperationsReportsController {
  constructor(
    @Inject(AcademicOperationsReportsService)
    private readonly service: AcademicOperationsReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get academic operations overview summary' })
  @ApiResponse({ status: 200, type: AcademicOperationsOverviewResponseEntity })
  getOverview(
    @Query() query: QueryAcademicOperationsOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AcademicOperationsOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get academic operations overview trend' })
  @ApiResponse({ status: 200, type: AcademicOperationsOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryAcademicOperationsOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AcademicOperationsOverviewTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get academic operations overview breakdown' })
  @ApiResponse({ status: 200, type: AcademicOperationsOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryAcademicOperationsOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AcademicOperationsOverviewBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get academic operations overview operational gap details' })
  @ApiResponse({ status: 200, type: AcademicOperationsOverviewDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QueryAcademicOperationsOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<AcademicOperationsOverviewDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }
}
