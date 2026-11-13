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
import { EmployeeWorkQueueService } from './services/employee-work-queue.service';
import {
  EmployeeWorkspaceResponseDto,
  EmployeeWorkItemDto,
  CompleteEmployeeTaskDto,
  AddEmployeeTaskCommentDto,
  WorkloadAnalyticsDto,
} from './dto/employee-command.dto';

@ApiTags('Employee Command Center')
@ApiBearerAuth()
@Controller('employee')
export class EmployeeCommandController {
  constructor(private readonly workQueueService: EmployeeWorkQueueService) {}

  @Get('workspace')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get unified daily operating workspace for current employee' })
  @ApiResponse({ status: 200, type: EmployeeWorkspaceResponseDto })
  async getWorkspace(
    @CurrentUser() user: AuthUserContext,
  ): Promise<EmployeeWorkspaceResponseDto> {
    return this.workQueueService.getEmployeeWorkspace(user);
  }

  @Get('tasks')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Query personal workday tasks filtered by bucket, domain or severity' })
  @ApiResponse({ status: 200, type: [EmployeeWorkItemDto] })
  @ApiQuery({ name: 'bucket', required: false, enum: ['CRITICAL', 'DUE_TODAY', 'UPCOMING', 'COMPLETED'] })
  @ApiQuery({ name: 'domain', required: false })
  @ApiQuery({ name: 'severity', required: false })
  async getTasks(
    @CurrentUser() user: AuthUserContext,
    @Query('bucket') bucket?: string,
    @Query('domain') domain?: string,
    @Query('severity') severity?: string,
  ): Promise<EmployeeWorkItemDto[]> {
    return this.workQueueService.getEmployeeTasks(user, { bucket, domain, severity });
  }

  @Post('tasks/:id/complete')
  @HttpCode(HttpStatus.OK)
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Complete a personal task with outcome metrics & closed-loop learning' })
  @ApiResponse({ status: 200, type: EmployeeWorkItemDto })
  async completeTask(
    @Param('id') id: string,
    @Body() dto: CompleteEmployeeTaskDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<EmployeeWorkItemDto> {
    return this.workQueueService.completeTask(id, user, dto);
  }

  @Post('tasks/:id/comment')
  @HttpCode(HttpStatus.CREATED)
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Add execution comment or note to a personal task' })
  @ApiResponse({ status: 201, type: EmployeeWorkItemDto })
  async addComment(
    @Param('id') id: string,
    @Body() dto: AddEmployeeTaskCommentDto,
    @CurrentUser() user: AuthUserContext,
  ): Promise<EmployeeWorkItemDto> {
    return this.workQueueService.addTaskComment(id, user, dto);
  }

  @Get('performance')
  @Auth({ schoolScoped: true })
  @ApiOperation({ summary: 'Get personal workload analytics and execution metrics' })
  @ApiResponse({ status: 200, type: WorkloadAnalyticsDto })
  async getPerformance(
    @CurrentUser() user: AuthUserContext,
  ): Promise<WorkloadAnalyticsDto> {
    const workspace = await this.workQueueService.getEmployeeWorkspace(user);
    return workspace.workload;
  }
}
