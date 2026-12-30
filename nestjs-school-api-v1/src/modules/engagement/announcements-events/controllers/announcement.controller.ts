import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../../platform/auth/decorators';
import {
  AnnouncementService,
  AnnouncementQueryService,
  AnnouncementWorkflowService,
  InteractionService,
} from '../services';
import {
  CreateAnnouncementDto,
  UpdateAnnouncementDto,
  QueryAnnouncementsDto,
  WorkflowActionDto,
  CreateCommentDto,
  CreateReactionDto,
} from '../dto';
import {
  AnnouncementType,
  AnnouncementStatus,
  NotificationPriority,
  ReactionType,
} from '@prisma/client';

@ApiTags('Announcements')
@Controller('announcements')
export class AnnouncementController {
  constructor(
    private readonly announcementService: AnnouncementService,
    private readonly queryService: AnnouncementQueryService,
    private readonly workflowService: AnnouncementWorkflowService,
    private readonly interactionService: InteractionService,
  ) {}

  // =========================================================================
  // CRUD OPERATIONS
  // =========================================================================

  @Post()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiResponse({ status: 201, description: 'Announcement created successfully' })
  async create(@Body() dto: CreateAnnouncementDto, @CurrentUser() user: any) {
    return this.announcementService.create({
      schoolId: user.schoolId,
      title: dto.title,
      titleAr: dto.titleAr,
      content: dto.content,
      contentAr: dto.contentAr,
      summary: dto.summary,
      summaryAr: dto.summaryAr,
      announcementType: dto.type as AnnouncementType,
      priority: dto.priority as any,
      audience: dto.targetAudience,
      publishAt: dto.publishAt ? new Date(dto.publishAt) : undefined,
      expireAt: dto.expireAt ? new Date(dto.expireAt) : undefined,
      isPinned: false,
      allowComments: dto.allowComments,
      requireCommentModeration: dto.requireCommentModeration,
      allowReactions: dto.allowReactions,
      createdBy: user.id,
      isDraft: dto.isDraft,
      attachments: dto.attachments,
    });
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all announcements with filtering' })
  @ApiResponse({ status: 200, description: 'Announcements retrieved successfully' })
  async findAll(@Query() query: QueryAnnouncementsDto, @CurrentUser() user: any) {
    return this.queryService.findAll({
      schoolId: user.schoolId,
      announcementType: query.announcementType as AnnouncementType,
      announcementStatus: query.announcementStatus as AnnouncementStatus,
      priority: query.priority as NotificationPriority,
      isPinned: query.isPinned,
      search: query.search,
      publishedOnly: query.publishedOnly,
      page: query.page,
      limit: query.limit,
      currentUser: {
        id: user.id,
        schoolId: user.schoolId,
        roles: user.roles,
      },
    });
  }

  @Get('pinned')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get pinned announcements' })
  async findPinned(@CurrentUser() user: any, @Query('limit') limit?: number) {
    return this.queryService.findPinned(user.schoolId, limit, {
      id: user.id,
      schoolId: user.schoolId,
      roles: user.roles,
    });
  }

  @Get('pending-approval')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcements pending approval' })
  async findPendingApproval(@CurrentUser() user: any) {
    return this.queryService.findPendingApproval(user.schoolId);
  }

  @Get('unread')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get unread announcements for current user' })
  async findUnread(@CurrentUser() user: any, @Query('limit') limit?: number) {
    return this.queryService.findUnread(user.schoolId, user.id, limit, {
      id: user.id,
      schoolId: user.schoolId,
      roles: user.roles,
    });
  }

  @Get('statistics')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcement statistics' })
  async getStatistics(@CurrentUser() user: any) {
    return this.queryService.getStatistics(user.schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcement by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.queryService.findById(id, user.schoolId, user.id, {
      id: user.id,
      schoolId: user.schoolId,
      roles: user.roles,
    });
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update announcement' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateAnnouncementDto,
    @CurrentUser() user: any,
  ) {
    return this.announcementService.update(
      id,
      user.schoolId,
      {
        title: dto.title,
        titleAr: dto.titleAr,
        content: dto.content,
        contentAr: dto.contentAr,
        summary: dto.summary,
        summaryAr: dto.summaryAr,
        announcementType: dto.type as AnnouncementType,
        priority: dto.priority as any,
        audience: dto.targetAudience,
        publishAt: dto.publishAt ? new Date(dto.publishAt) : undefined,
        expireAt: dto.expireAt ? new Date(dto.expireAt) : undefined,
        allowComments: dto.allowComments,
        requireCommentModeration: dto.requireCommentModeration,
        allowReactions: dto.allowReactions,
        attachments: dto.attachments,
      },
      { id: user.id, roles: user.roles || [] },
    );
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete announcement' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    await this.announcementService.delete(id, user.schoolId, user.id, {
      id: user.id,
      roles: user.roles || [],
    });
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Restore deleted announcement' })
  async restore(@Param('id') id: string, @CurrentUser() user: any) {
    return this.announcementService.restore(id, user.schoolId);
  }

  // =========================================================================
  // WORKFLOW OPERATIONS
  // =========================================================================

  @Post(':id/submit')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Submit announcement for approval' })
  async submitForApproval(@Param('id') id: string, @CurrentUser() user: any) {
    return this.workflowService.submitForApproval(id, user.schoolId, {
      id: user.id,
      roles: user.roles || [],
    });
  }

  @Post(':id/approve')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Approve announcement' })
  async approve(@Param('id') id: string, @CurrentUser() user: any) {
    return this.workflowService.approve(id, user.schoolId, user.id);
  }

  @Post(':id/reject')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Reject announcement' })
  async reject(@Param('id') id: string, @Body() dto: WorkflowActionDto, @CurrentUser() user: any) {
    return this.workflowService.reject(id, user.schoolId, user.id, dto.reason!);
  }

  @Post(':id/publish')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Publish announcement' })
  async publish(@Param('id') id: string, @CurrentUser() user: any) {
    return this.workflowService.publish(id, user.schoolId, user.id);
  }

  @Post(':id/archive')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Archive announcement' })
  async archive(@Param('id') id: string, @CurrentUser() user: any) {
    return this.workflowService.archive(id, user.schoolId, {
      id: user.id,
      roles: user.roles || [],
    });
  }

  @Post(':id/unarchive')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Unarchive announcement' })
  async unarchive(@Param('id') id: string, @CurrentUser() user: any) {
    return this.workflowService.unarchive(id, user.schoolId);
  }

  @Post(':id/pin')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Pin announcement' })
  async pin(@Param('id') id: string, @CurrentUser() user: any) {
    return this.announcementService.pin(id, user.schoolId);
  }

  @Post(':id/unpin')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Unpin announcement' })
  async unpin(@Param('id') id: string, @CurrentUser() user: any) {
    return this.announcementService.unpin(id, user.schoolId);
  }

  // =========================================================================
  // INTERACTIONS
  // =========================================================================

  @Get(':id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcement comments' })
  async getComments(
    @Param('id') id: string,
    @CurrentUser() user: any,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.queryService.getComments(id, page, limit, {
      id: user.id,
      schoolId: user.schoolId,
      roles: user.roles,
    });
  }

  @Post(':id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add comment to announcement' })
  async addComment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: any,
  ) {
    return this.interactionService.addAnnouncementComment(id, {
      content: dto.content,
      userId: user.id,
      parentId: dto.parentId,
    });
  }

  @Get(':id/reactions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcement reaction summary' })
  async getReactions(@Param('id') id: string, @CurrentUser() user: any) {
    return this.queryService.getReactionSummary(id, {
      id: user.id,
      schoolId: user.schoolId,
      roles: user.roles,
    });
  }

  @Post(':id/reactions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Toggle reaction on announcement' })
  async toggleReaction(
    @Param('id') id: string,
    @Body() dto: CreateReactionDto,
    @CurrentUser() user: any,
  ) {
    return this.interactionService.toggleAnnouncementReaction(
      id,
      user.id,
      dto.type as ReactionType,
    );
  }
}
