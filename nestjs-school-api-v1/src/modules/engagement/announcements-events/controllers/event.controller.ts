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
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../../platform/auth/decorators';
import {
  EventService,
  EventQueryService,
  EventRsvpService,
  EventPhotoService,
  InteractionService,
} from '../services';
import {
  CreateEventDto,
  UpdateEventDto,
  QueryEventsDto,
  RsvpDto,
  AddPhotoDto,
  CreateCommentDto,
  CreateReactionDto,
} from '../dto';
import {
  EventType,
  EventStatus,
  NotificationPriority,
  RsvpStatus,
  ReactionType,
} from '@prisma/client';

@ApiTags('Events')
@Controller('events')
export class EventController {
  constructor(
    private readonly eventService: EventService,
    private readonly queryService: EventQueryService,
    private readonly rsvpService: EventRsvpService,
    private readonly photoService: EventPhotoService,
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
  @ApiOperation({ summary: 'Create a new event' })
  @ApiResponse({ status: 201, description: 'Event created successfully' })
  async create(@Body() dto: CreateEventDto, @CurrentUser() user: any) {
    return this.eventService.create({
      schoolId: user.schoolId,
      title: dto.title,
      titleAr: dto.titleAr,
      description: dto.description,
      descriptionAr: dto.descriptionAr,
      summary: dto.summary,
      eventType: dto.type as EventType,
      priority: dto.priority as any,
      startTime: new Date(dto.schedule.startDate),
      endTime: new Date(dto.schedule.endDate),
      timezone: dto.schedule.timezone,
      isAllDay: false,
      venue: dto.location?.venue,
      venueAr: undefined,
      room: dto.location?.room,
      address: dto.location?.address,
      mapsLink: dto.location?.mapsLink,
      audience: dto.targetAudience,
      requireRsvp: dto.requireRsvp,
      rsvpDeadline: dto.rsvpDeadline ? new Date(dto.rsvpDeadline) : undefined,
      maxAttendees: dto.maxAttendees,
      allowWaitlist: false,
      allowComments: dto.allowComments,
      requireCommentModeration: dto.requireCommentModeration,
      allowReactions: dto.allowReactions,
      allowPhotos: true,
      contactName: dto.contactName,
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
      createdBy: user.id,
      isDraft: dto.isDraft,
    });
  }

  @Get()
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all events with filtering' })
  async findAll(@Query() query: QueryEventsDto, @CurrentUser() user: any) {
    return this.queryService.findAll({
      schoolId: user.schoolId,
      eventType: query.eventType as EventType,
      eventStatus: query.eventStatus as EventStatus,
      priority: query.priority as NotificationPriority,
      search: query.search,
      startDate: query.startDate ? new Date(query.startDate) : undefined,
      endDate: query.endDate ? new Date(query.endDate) : undefined,
      page: query.page,
      limit: query.limit,
    });
  }

  @Get('upcoming')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get upcoming events' })
  async findUpcoming(@CurrentUser() user: any, @Query('limit') limit?: number) {
    return this.queryService.findUpcoming(user.schoolId, limit);
  }

  @Get('today')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: "Get today's events" })
  async findToday(@CurrentUser() user: any) {
    return this.queryService.findToday(user.schoolId);
  }

  @Get('this-week')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: "Get this week's events" })
  async findThisWeek(@CurrentUser() user: any) {
    return this.queryService.findThisWeek(user.schoolId);
  }

  @Get('calendar')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get events for calendar view' })
  @ApiQuery({ name: 'month', required: false })
  @ApiQuery({ name: 'year', required: false })
  async getCalendar(
    @Query('month') month: string,
    @Query('year') year: string,
    @CurrentUser() user: any,
  ) {
    const now = new Date();
    const m = month ? parseInt(month) : now.getMonth() + 1;
    const y = year ? parseInt(year) : now.getFullYear();
    return this.queryService.findByMonth(user.schoolId, y, m);
  }

  @Get('statistics')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event statistics' })
  async getStatistics(@CurrentUser() user: any) {
    return this.queryService.getStatistics(user.schoolId);
  }

  @Get(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event by ID' })
  async findOne(@Param('id') id: string, @CurrentUser() user: any) {
    return this.queryService.findById(id, user.schoolId);
  }

  @Patch(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update event' })
  async update(@Param('id') id: string, @Body() dto: UpdateEventDto, @CurrentUser() user: any) {
    return this.eventService.update(id, user.schoolId, {
      title: dto.title,
      titleAr: dto.titleAr,
      description: dto.description,
      descriptionAr: dto.descriptionAr,
      summary: dto.summary,
      eventType: dto.type as EventType,
      priority: dto.priority as any,
      startTime: dto.schedule?.startDate ? new Date(dto.schedule.startDate) : undefined,
      endTime: dto.schedule?.endDate ? new Date(dto.schedule.endDate) : undefined,
      timezone: dto.schedule?.timezone,
      isAllDay: undefined,
      venue: dto.location?.venue,
      venueAr: undefined,
      room: dto.location?.room,
      address: dto.location?.address,
      mapsLink: dto.location?.mapsLink,
      audience: dto.targetAudience,
      requireRsvp: dto.requireRsvp,
      rsvpDeadline: dto.rsvpDeadline ? new Date(dto.rsvpDeadline) : undefined,
      maxAttendees: dto.maxAttendees,
      allowWaitlist: undefined,
      allowComments: dto.allowComments,
      requireCommentModeration: dto.requireCommentModeration,
      allowReactions: dto.allowReactions,
      allowPhotos: undefined,
      contactName: dto.contactName,
      contactEmail: dto.contactEmail,
      contactPhone: dto.contactPhone,
    });
  }

  @Delete(':id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete event' })
  async remove(@Param('id') id: string, @CurrentUser() user: any) {
    await this.eventService.delete(id, user.schoolId, user.id);
  }

  @Post(':id/restore')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Restore deleted event' })
  async restore(@Param('id') id: string, @CurrentUser() user: any) {
    return this.eventService.restore(id, user.schoolId);
  }

  // =========================================================================
  // STATUS MANAGEMENT
  // =========================================================================

  @Post(':id/confirm')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Confirm event' })
  async confirm(@Param('id') id: string, @CurrentUser() user: any) {
    return this.eventService.confirm(id, user.schoolId, user.id);
  }

  @Post(':id/cancel')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Cancel event' })
  async cancel(@Param('id') id: string, @Body('reason') reason: string, @CurrentUser() user: any) {
    return this.eventService.cancel(id, user.schoolId, user.id, reason);
  }

  @Post(':id/complete')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Mark event as complete' })
  async complete(@Param('id') id: string, @CurrentUser() user: any) {
    return this.eventService.complete(id, user.schoolId);
  }

  @Post(':id/postpone')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Postpone event' })
  async postpone(
    @Param('id') id: string,
    @Body('newStartTime') newStartTime?: string,
    @Body('newEndTime') newEndTime?: string,
    @CurrentUser() user?: any,
  ) {
    return this.eventService.postpone(
      id,
      user.schoolId,
      newStartTime ? new Date(newStartTime) : undefined,
      newEndTime ? new Date(newEndTime) : undefined,
    );
  }

  @Post(':id/reschedule')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Reschedule postponed event' })
  async reschedule(
    @Param('id') id: string,
    @Body('startTime') startTime: string,
    @Body('endTime') endTime: string,
    @CurrentUser() user: any,
  ) {
    return this.eventService.reschedule(
      id,
      user.schoolId,
      new Date(startTime),
      new Date(endTime),
      user.id,
    );
  }

  // =========================================================================
  // RSVP
  // =========================================================================

  @Get(':id/rsvps')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event RSVPs' })
  async getRsvps(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.queryService.getRsvps(id, page, limit);
  }

  @Get(':id/rsvp-summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get RSVP summary' })
  async getRsvpSummary(@Param('id') id: string) {
    return this.queryService.getRsvpSummary(id);
  }

  @Get(':id/my-rsvp')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get current user RSVP' })
  async getMyRsvp(@Param('id') id: string, @CurrentUser() user: any) {
    return this.rsvpService.getUserRsvp(id, user.id);
  }

  @Post(':id/rsvp')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Submit RSVP' })
  async submitRsvp(@Param('id') id: string, @Body() dto: RsvpDto, @CurrentUser() user: any) {
    return this.rsvpService.submitRsvp({
      eventId: id,
      userId: user.id,
      status: dto.status as RsvpStatus,
      guestCount: dto.attendeesCount,
    });
  }

  @Delete(':id/rsvp')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel RSVP' })
  async cancelRsvp(@Param('id') id: string, @CurrentUser() user: any) {
    await this.rsvpService.cancelRsvp(id, user.id);
  }

  // =========================================================================
  // ATTENDANCE
  // =========================================================================

  @Get(':id/attendees')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event attendees' })
  async getAttendees(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.queryService.getAttendees(id, page, limit);
  }

  @Post(':id/check-in/:userId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Check in attendee' })
  async checkIn(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() user: any,
  ) {
    return this.rsvpService.checkIn(id, userId, user.id);
  }

  @Post(':id/check-out/:userId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Check out attendee' })
  async checkOut(@Param('id') id: string, @Param('userId') userId: string) {
    return this.rsvpService.checkOut(id, userId);
  }

  // =========================================================================
  // PHOTOS
  // =========================================================================

  @Get(':id/photos')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event photos' })
  async getPhotos(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.photoService.getPhotos(id, page, limit);
  }

  @Post(':id/photos')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add photo to event' })
  async addPhoto(@Param('id') id: string, @Body() dto: AddPhotoDto, @CurrentUser() user: any) {
    return this.photoService.addPhoto({
      eventId: id,
      uploadedBy: user.id,
      photoUrl: dto.photoUrl,
      thumbnailUrl: dto.thumbnailUrl,
      caption: dto.caption,
      captionAr: dto.captionAr,
      isCover: dto.isCover,
    });
  }

  @Post(':id/photos/:photoId/set-cover')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Set photo as cover' })
  async setCoverPhoto(@Param('id') id: string, @Param('photoId') photoId: string) {
    return this.photoService.setCoverPhoto(id, photoId);
  }

  @Delete(':id/photos/:photoId')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete photo' })
  async deletePhoto(@Param('photoId') photoId: string) {
    await this.photoService.deletePhoto(photoId);
  }

  // =========================================================================
  // INTERACTIONS
  // =========================================================================

  @Get(':id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event comments' })
  async getComments(
    @Param('id') id: string,
    @Query('page') page?: number,
    @Query('limit') limit?: number,
  ) {
    return this.queryService.getComments(id, page, limit);
  }

  @Post(':id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add comment to event' })
  async addComment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: any,
  ) {
    return this.interactionService.addEventComment(id, {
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
  @ApiOperation({ summary: 'Get event reaction summary' })
  async getReactions(@Param('id') id: string) {
    return this.queryService.getReactionSummary(id);
  }

  @Post(':id/reactions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Toggle reaction on event' })
  async toggleReaction(
    @Param('id') id: string,
    @Body() dto: CreateReactionDto,
    @CurrentUser() user: any,
  ) {
    return this.interactionService.toggleEventReaction(id, user.id, dto.type as ReactionType);
  }
}
