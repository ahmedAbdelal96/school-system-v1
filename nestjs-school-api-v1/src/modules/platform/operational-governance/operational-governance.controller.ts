import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth, ApiQuery } from '@nestjs/swagger';
import { Auth } from '../auth/decorators/auth.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';
import { OperationalEventService } from './services/operational-event.service';
import { SLAComplianceService } from './services/sla-compliance.service';
import { GovernanceReportService } from './services/governance-report.service';
import { AuditSearchService } from './services/audit-search.service';
import { DecisionContextService } from './services/decision-context.service';
import {
  OperationalEventDto,
  RecordOperationalEventDto,
  SLAComplianceReportDto,
  GovernanceReportsResponseDto,
  AuditSearchResultDto,
  EntityHistoryResponseDto,
  DecisionContextDto,
} from './dto/operational-governance.dto';

@ApiTags('Operational Governance & Audit Intelligence')
@ApiBearerAuth()
@Controller('governance')
export class OperationalGovernanceController {
  constructor(
    private readonly eventService: OperationalEventService,
    private readonly slaService: SLAComplianceService,
    private readonly reportService: GovernanceReportService,
    private readonly searchService: AuditSearchService,
    private readonly decisionService: DecisionContextService,
  ) {}

  @Get('events')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Query immutable operational event ledger' })
  @ApiResponse({ status: 200, type: [OperationalEventDto] })
  @ApiQuery({ name: 'entityType', required: false })
  @ApiQuery({ name: 'entityId', required: false })
  @ApiQuery({ name: 'eventType', required: false })
  async getEvents(
    @CurrentUser() user: AuthUserContext,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('eventType') eventType?: string,
  ): Promise<OperationalEventDto[]> {
    const schoolId = user.schoolId || '';
    return this.eventService.getEvents(schoolId, { entityType, entityId, eventType });
  }

  @Post('events')
  @HttpCode(HttpStatus.CREATED)
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Record an immutable operational event in the ledger' })
  @ApiResponse({ status: 201, type: OperationalEventDto })
  async recordEvent(
    @Body() dto: RecordOperationalEventDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<OperationalEventDto> {
    const schoolId = user.schoolId || '';
    const actorId = user.sub || '';
    const actorRole = (user.roles && user.roles[0]) || 'Staff';
    const actorName = (user as any).fullName || 'Staff Member';
    return this.eventService.recordEvent(schoolId, actorId, actorRole, actorName, dto);
  }

  @Get('sla')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get institutional and departmental SLA compliance report' })
  @ApiResponse({ status: 200, type: SLAComplianceReportDto })
  async getSLAReport(
    @CurrentUser() user: AuthUserContext,
  ): Promise<SLAComplianceReportDto> {
    const schoolId = user.schoolId || '';
    return this.slaService.getSLAComplianceReport(schoolId);
  }

  @Get('decisions')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get historical decision contexts with rationale and outcomes' })
  @ApiResponse({ status: 200, type: [DecisionContextDto] })
  async getDecisions(
    @CurrentUser() user: AuthUserContext,
    @Query('entityId') entityId?: string,
  ): Promise<DecisionContextDto[]> {
    const schoolId = user.schoolId || '';
    return this.decisionService.getDecisionContexts(schoolId, entityId);
  }

  @Get('reports')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Generate operational compliance and financial governance audit packages' })
  @ApiResponse({ status: 200, type: GovernanceReportsResponseDto })
  async getReports(
    @CurrentUser() user: AuthUserContext,
  ): Promise<GovernanceReportsResponseDto> {
    const schoolId = user.schoolId || '';
    return this.reportService.generateGovernanceReports(schoolId);
  }

  @Get('search')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Natural language and keyword search across governance audit records' })
  @ApiResponse({ status: 200, type: [AuditSearchResultDto] })
  @ApiQuery({ name: 'q', required: true })
  async searchAudit(
    @CurrentUser() user: AuthUserContext,
    @Query('q') query: string,
  ): Promise<AuditSearchResultDto[]> {
    const schoolId = user.schoolId || '';
    return this.searchService.searchAuditTrail(schoolId, query);
  }

  @Get('entity/:id/history')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get chronological lifecycle event history of a specific entity' })
  @ApiResponse({ status: 200, type: EntityHistoryResponseDto })
  async getEntityHistory(
    @Param('id') id: string,
    @CurrentUser() user: AuthUserContext,
  ): Promise<EntityHistoryResponseDto> {
    const schoolId = user.schoolId || '';
    return this.eventService.getEntityHistory(schoolId, id);
  }
}
