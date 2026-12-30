import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiOkResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { DashboardService, OmniboxResponse } from './dashboard.service';
import { SchoolTodayService, SchoolTodayResponse } from './school-today.service';
import { OperationalIntelligenceService } from './services/operational-intelligence.service';
import { DashboardSummaryDto, ExecutiveDashboardDto } from './dto/dashboard-summary.dto';
import { OperationalIntelligenceResponseDto } from './dto/operational-intelligence.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';
import { Auth } from '../auth/decorators/auth.decorator';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(
    private readonly dashboardService: DashboardService,
    private readonly operationalIntelligenceService: OperationalIntelligenceService,
    private readonly schoolTodayService: SchoolTodayService,
  ) {}

  @Get('summary')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get basic dashboard summary statistics' })
  @ApiOkResponse({ type: DashboardSummaryDto })
  async getSummary(@CurrentUser() user: AuthUserContext): Promise<DashboardSummaryDto> {
    return this.dashboardService.getSummary(user);
  }

  @Get('executive')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager', 'Accountant'] })
  @ApiOperation({ summary: 'Get complete executive decision-making cockpit metrics for School Owner & Principal' })
  @ApiOkResponse({ type: ExecutiveDashboardDto })
  async getExecutiveDashboard(@CurrentUser() user: AuthUserContext): Promise<ExecutiveDashboardDto> {
    return this.dashboardService.getExecutiveDashboard(user);
  }

  @Get('intelligence')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager', 'Accountant'] })
  @ApiOperation({ summary: 'Get centralized cross-domain Operational Intelligence & Priority Risk Queue' })
  @ApiOkResponse({ type: OperationalIntelligenceResponseDto })
  async getOperationalIntelligence(
    @CurrentUser() user: AuthUserContext,
  ): Promise<OperationalIntelligenceResponseDto> {
    return this.operationalIntelligenceService.getOperationalIntelligence(user);
  }

  @Get('today')
  @Auth({
    schoolScoped: true,
    roles: ['Admin', 'Manager', 'Accountant', 'Librarian', 'Nurse', 'Counselor', 'HR', 'Receptionist'],
  })
  @ApiOperation({
    summary: 'School day overview: computed attendance, finance, timetable, results, clinic, library, complaints, admission and messaging sections; sections the role may not see are null',
  })
  async getToday(@CurrentUser() user: AuthUserContext): Promise<SchoolTodayResponse> {
    return this.schoolTodayService.getToday(user);
  }

  @Get('omnibox')
  @Auth({
    schoolScoped: true,
    roles: ['Admin', 'Manager', 'Accountant', 'Receptionist', 'Counselor', 'Librarian', 'Nurse'],
  })
  @ApiOperation({ summary: 'Universal Omnibox global entity search (Ctrl+K)' })
  @ApiQuery({ name: 'q', required: true, description: 'Search query string' })
  async searchOmnibox(
    @Query('q') query: string,
    @CurrentUser() user: AuthUserContext,
  ): Promise<OmniboxResponse> {
    return this.dashboardService.searchOmnibox(query, user);
  }
}

