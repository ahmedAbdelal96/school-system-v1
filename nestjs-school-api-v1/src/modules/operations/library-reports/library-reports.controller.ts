import { Controller, Get, Inject, Query } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { QueryLibraryOverviewDto } from './dto';
import {
  LibraryOverviewBreakdownResponseEntity,
  LibraryOverviewDetailsResponseEntity,
  LibraryOverviewResponseEntity,
  LibraryOverviewTrendResponseEntity,
} from './entities';
import { LibraryReportsService } from './library-reports.service';

@ApiTags('Library Reports')
@Controller('library-reports')
export class LibraryReportsController {
  constructor(
    @Inject(LibraryReportsService)
    private readonly service: LibraryReportsService,
  ) {}

  @Get('overview')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get library operations overview summary' })
  @ApiResponse({ status: 200, type: LibraryOverviewResponseEntity })
  getOverview(
    @Query() query: QueryLibraryOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<LibraryOverviewResponseEntity> {
    return this.service.getOverview(query, user, schoolId);
  }

  @Get('overview/trend')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get library operations trend' })
  @ApiResponse({ status: 200, type: LibraryOverviewTrendResponseEntity })
  getOverviewTrend(
    @Query() query: QueryLibraryOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<LibraryOverviewTrendResponseEntity> {
    return this.service.getOverviewTrend(query, user, schoolId);
  }

  @Get('overview/breakdown')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get library operations breakdown by category/class/borrower type' })
  @ApiResponse({ status: 200, type: LibraryOverviewBreakdownResponseEntity })
  getOverviewBreakdown(
    @Query() query: QueryLibraryOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<LibraryOverviewBreakdownResponseEntity> {
    return this.service.getOverviewBreakdown(query, user, schoolId);
  }

  @Get('overview/details')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin', 'Librarian', 'Auditor'], requireSchoolAccess: true })
  @ApiOperation({ summary: 'Get actionable overdue/active borrowing detail rows' })
  @ApiResponse({ status: 200, type: LibraryOverviewDetailsResponseEntity })
  getOverviewDetails(
    @Query() query: QueryLibraryOverviewDto,
    @CurrentUser() user: any,
    @CurrentSchool() schoolId?: string,
  ): Promise<LibraryOverviewDetailsResponseEntity> {
    return this.service.getOverviewDetails(query, user, schoolId);
  }
}
