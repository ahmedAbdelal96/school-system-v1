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
import { InterventionOutcomeService } from './services/intervention-outcome.service';
import {
  RecordInterventionOutcomeDto,
  InterventionOutcomeDto,
  EffectivenessOverviewDto,
  LearningDatasetRecordDto,
} from './dto/intervention-outcome.dto';

@ApiTags('Intelligence Intervention Outcomes')
@ApiBearerAuth()
@Controller('intelligence/interventions')
export class IntelligenceOutcomeController {
  constructor(private readonly outcomeService: InterventionOutcomeService) {}

  @Get('outcomes')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:view'] })
  @ApiOperation({ summary: 'Query historical intervention outcomes with before/after metric snapshots' })
  @ApiResponse({ status: 200, type: [InterventionOutcomeDto] })
  @ApiQuery({ name: 'domain', required: false })
  @ApiQuery({ name: 'classification', required: false })
  @ApiQuery({ name: 'role', required: false })
  async getOutcomes(
    @CurrentUser() user: AuthUserContext,
    @Query('domain') domain?: string,
    @Query('classification') classification?: string,
    @Query('role') role?: string,
  ): Promise<InterventionOutcomeDto[]> {
    const schoolId = user.schoolId || '';
    return this.outcomeService.getOutcomes(schoolId, { domain, classification, role });
  }

  @Get('effectiveness')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:view'] })
  @ApiOperation({ summary: 'Get institutional effectiveness score, role metrics & AI readiness summary' })
  @ApiResponse({ status: 200, type: EffectivenessOverviewDto })
  async getEffectivenessOverview(
    @CurrentUser() user: AuthUserContext,
  ): Promise<EffectivenessOverviewDto> {
    const schoolId = user.schoolId || '';
    return this.outcomeService.getEffectivenessOverview(schoolId);
  }

  @Post(':id/outcome')
  @HttpCode(HttpStatus.CREATED)
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:manage'] })
  @ApiOperation({ summary: 'Record evaluation and outcome metrics for an intervention task' })
  @ApiResponse({ status: 201, type: InterventionOutcomeDto })
  async recordOutcome(
    @Param('id') id: string,
    @Body() dto: RecordInterventionOutcomeDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<InterventionOutcomeDto> {
    const schoolId = user.schoolId || '';
    const userId = user.sub || '';
    return this.outcomeService.recordOutcome(id, schoolId, userId, dto);
  }

  @Get('learning-dataset')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:view'] })
  @ApiOperation({ summary: 'Export clean normalized AI dataset for Q3 predictive models' })
  @ApiResponse({ status: 200, type: [LearningDatasetRecordDto] })
  async getLearningDataset(
    @CurrentUser() user: AuthUserContext,
  ): Promise<LearningDatasetRecordDto[]> {
    const schoolId = user.schoolId || '';
    return this.outcomeService.getLearningDataset(schoolId);
  }
}
