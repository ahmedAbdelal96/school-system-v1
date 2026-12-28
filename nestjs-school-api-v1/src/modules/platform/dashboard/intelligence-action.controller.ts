import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiOkResponse, ApiBearerAuth } from '@nestjs/swagger';
import { InterventionEngineService } from './services/intervention-engine.service';
import {
  InterventionTaskDto,
  CompleteInterventionDto,
  AssignInterventionDto,
  EscalateInterventionDto,
  QueryInterventionsDto,
} from './dto/intervention-engine.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { AuthUserContext } from '../auth/interface/auth-user-context.interface';
import { Auth } from '../auth/decorators/auth.decorator';

@ApiTags('Intelligence Actions')
@ApiBearerAuth()
@Controller('intelligence/actions')
export class IntelligenceActionController {
  constructor(private readonly interventionEngineService: InterventionEngineService) {}

  @Get()
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:view'] })
  @ApiOperation({ summary: 'Get active intervention actions & workflow task queue' })
  @ApiOkResponse({ type: [InterventionTaskDto] })
  async getActions(
    @Query() query: QueryInterventionsDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<InterventionTaskDto[]> {
    return this.interventionEngineService.getInterventionTasks(user.schoolId || '', query);
  }

  @Post(':id/complete')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:manage'] })
  @ApiOperation({ summary: 'Mark an intervention action workflow as completed' })
  @ApiOkResponse({ type: InterventionTaskDto })
  async completeAction(
    @Param('id') id: string,
    @Body() dto: CompleteInterventionDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<InterventionTaskDto> {
    return this.interventionEngineService.completeIntervention(id, user.schoolId || '', user.sub, dto);
  }

  @Post(':id/assign')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:manage'] })
  @ApiOperation({ summary: 'Assign an intervention action to a staff member or role' })
  @ApiOkResponse({ type: InterventionTaskDto })
  async assignAction(
    @Param('id') id: string,
    @Body() dto: AssignInterventionDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<InterventionTaskDto> {
    return this.interventionEngineService.assignIntervention(id, user.schoolId || '', user.sub, dto);
  }

  @Post(':id/escalate')
  @Auth({ schoolScoped: true, roles: ['Admin', 'Manager'], permissions: ['VIEW_STUDENTS', 'finance:reports:read', 'complaints:manage'] })
  @ApiOperation({ summary: 'Escalate an intervention action priority to Principal' })
  @ApiOkResponse({ type: InterventionTaskDto })
  async escalateAction(
    @Param('id') id: string,
    @Body() dto: EscalateInterventionDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<InterventionTaskDto> {
    return this.interventionEngineService.escalateIntervention(id, user.schoolId || '', user.sub, dto);
  }
}
