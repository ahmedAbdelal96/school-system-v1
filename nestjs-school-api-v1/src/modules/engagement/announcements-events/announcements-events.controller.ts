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
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiQuery,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../platform/auth/decorators';
import {
  QueryAnnouncementsEventsDto,
  CreateAnnouncementDto,
  CreateEventDto,
  UpdateAnnouncementDto,
  UpdateEventDto,
  CreateCommentDto,
  CreateReactionDto,
  RsvpDto,
} from './dto';
import {
  AnnouncementEntity,
  AnnouncementWithInteractionsEntity,
  PaginatedAnnouncementsResponse,
  EventEntity,
  EventWithInteractionsEntity,
  PaginatedEventsResponse,
} from './entities';
import { AnnouncementsEventsService } from './announcements-events.service';

@ApiTags('Announcements & Events')
@Controller('announcements-events')
export class AnnouncementsEventsController {
  constructor(private readonly announcementsEventsService: AnnouncementsEventsService) {}

  // ===============================
  // ANNOUNCEMENTS ENDPOINTS
  // ===============================
  /**
   * @desc Create a new announcement
   * @param createAnnouncementDto - The data for creating the announcement
   * @param user - The current user
   * @returns The created announcement
   */

  @Post('announcements')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new announcement' })
  @ApiResponse({
    status: 201,
    type: AnnouncementEntity,
    description: 'Announcement created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid announcement data' })
  @ApiResponse({
    status: 403,
    description: 'Forbidden - cannot create announcements for other schools',
  })
  async createAnnouncement(
    @Body() createAnnouncementDto: CreateAnnouncementDto,
    @CurrentUser() user: any,
  ): Promise<AnnouncementEntity> {
    return this.announcementsEventsService.createAnnouncement(createAnnouncementDto, user);
  }

  /**
   * @desc Get all announcements with filtering and pagination
   * @param query - The query parameters
   * @param user - The current user
   * @returns The announcements
   */

  @Get('announcements')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all announcements with filtering and pagination' })
  @ApiResponse({
    status: 200,
    type: PaginatedAnnouncementsResponse,
    description: 'Announcements retrieved successfully',
  })
  @ApiQuery({
    name: 'announcementType',
    required: false,
    description: 'Filter by announcement type',
  })
  @ApiQuery({
    name: 'announcementStatus',
    required: false,
    description: 'Filter by announcement status',
  })
  @ApiQuery({ name: 'search', required: false, description: 'Search in title and content' })
  @ApiQuery({
    name: 'activeOnly',
    required: false,
    description: 'Include only active announcements',
  })
  @ApiQuery({ name: 'page', required: false, description: 'Page number', example: 1 })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page', example: 10 })
  async findAnnouncements(
    @Query() query: QueryAnnouncementsEventsDto,
    @CurrentUser() user: any,
  ): Promise<PaginatedAnnouncementsResponse> {
    return this.announcementsEventsService.findAnnouncements(query, user);
  }

  /**
   * @desc Get announcement by ID
   * @param id - The ID of the announcement
   * @param user - The current user
   * @returns The announcement
   */
  @Get('announcements/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcement by ID' })
  @ApiResponse({
    status: 200,
    type: AnnouncementWithInteractionsEntity,
    description: 'Announcement retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  @ApiResponse({ status: 403, description: 'Forbidden - no access to this announcement' })
  async findOneAnnouncement(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ): Promise<AnnouncementWithInteractionsEntity> {
    return this.announcementsEventsService.findOneAnnouncement(id, user);
  }

  /**
   * @desc Update announcement
   * @param id - The ID of the announcement
   * @param updateAnnouncementDto - The data for updating the announcement
   * @param user - The current user
   * @returns The updated announcement
   */
  @Patch('announcements/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update announcement' })
  @ApiResponse({
    status: 200,
    type: AnnouncementEntity,
    description: 'Announcement updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  @ApiResponse({ status: 403, description: 'Forbidden - can only edit own announcements' })
  async updateAnnouncement(
    @Param('id') id: string,
    @Body() updateAnnouncementDto: UpdateAnnouncementDto,
    @CurrentUser() user: any,
  ): Promise<AnnouncementEntity> {
    return this.announcementsEventsService.updateAnnouncement(id, updateAnnouncementDto, user);
  }

  /**
   * @desc Delete announcement
   * @param id - The ID of the announcement
   * @param user - The current user
   * @returns The deleted announcement
   */
  @Delete('announcements/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Delete announcement' })
  @ApiResponse({
    status: 200,
    description: 'Announcement deleted successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  @ApiResponse({ status: 403, description: 'Forbidden - can only delete own announcements' })
  async removeAnnouncement(@Param('id') id: string, @CurrentUser() user: any): Promise<void> {
    return this.announcementsEventsService.removeAnnouncement(id, user);
  }

  /**
   * @desc Publish draft announcement
   * @param id - The ID of the announcement
   * @param user - The current user
   * @returns The published announcement
   */
  @Post('announcements/:id/publish')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Publish draft announcement' })
  @ApiResponse({
    status: 200,
    type: AnnouncementEntity,
    description: 'Announcement published successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  @ApiResponse({ status: 400, description: 'Announcement already published' })
  async publishAnnouncement(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ): Promise<AnnouncementEntity> {
    return this.announcementsEventsService.publishAnnouncement(id, user);
  }

  /**
   * @desc Archive announcement
   * @param id - The ID of the announcement
   * @param user - The current user
   * @returns The archived announcement
   */
  @Post('announcements/:id/archive')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Archive announcement' })
  @ApiResponse({
    status: 200,
    type: AnnouncementEntity,
    description: 'Announcement archived successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async archiveAnnouncement(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ): Promise<AnnouncementEntity> {
    return this.announcementsEventsService.archiveAnnouncement(id, user);
  }

  // ===============================
  // EVENTS ENDPOINTS
  // ===============================

  /**
   * @desc Create a new event
   * @param createEventDto - The data for creating the event
   * @param user - The current user
   * @returns The created event
   */
  @Post('events')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Create a new event' })
  @ApiResponse({
    status: 201,
    type: EventEntity,
    description: 'Event created successfully',
  })
  @ApiResponse({ status: 400, description: 'Invalid event data' })
  @ApiResponse({ status: 403, description: 'Forbidden - cannot create events for other schools' })
  async createEvent(
    @Body() createEventDto: CreateEventDto,
    @CurrentUser() user: any,
  ): Promise<EventEntity> {
    return this.announcementsEventsService.createEvent(createEventDto, user);
  }

  /**
   * @desc Get all events with filtering and pagination
   * @param query - The query parameters
   * @param user - The current user
   * @returns The events
   */
  @Get('events')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get all events with filtering and pagination' })
  @ApiResponse({
    status: 200,
    type: PaginatedEventsResponse,
    description: 'Events retrieved successfully',
  })
  @ApiQuery({ name: 'eventType', required: false, description: 'Filter by event type' })
  @ApiQuery({ name: 'eventStatus', required: false, description: 'Filter by event status' })
  @ApiQuery({ name: 'startDate', required: false, description: 'Filter by start date' })
  @ApiQuery({ name: 'endDate', required: false, description: 'Filter by end date' })
  @ApiQuery({ name: 'search', required: false, description: 'Search in title and description' })
  @ApiQuery({ name: 'activeOnly', required: false, description: 'Include only active events' })
  @ApiQuery({ name: 'page', required: false, description: 'Page number', example: 1 })
  @ApiQuery({ name: 'limit', required: false, description: 'Items per page', example: 10 })
  async findEvents(
    @Query() query: QueryAnnouncementsEventsDto,
    @CurrentUser() user: any,
  ): Promise<PaginatedEventsResponse> {
    return this.announcementsEventsService.findEvents(query, user);
  }

  /**
   * @desc Get upcoming events
   * @param limit - The number of events to retrieve
   * @param user - The current user
   * @returns The upcoming events
   */
  @Get('events/upcoming')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get upcoming events' })
  @ApiResponse({
    status: 200,
    type: PaginatedEventsResponse,
    description: 'Upcoming events retrieved successfully',
  })
  @ApiQuery({
    name: 'limit',
    required: false,
    description: 'Number of events to retrieve',
    example: 5,
  })
  async getUpcomingEvents(
    @Query('limit') limit: string,
    @CurrentUser() user: any,
  ): Promise<PaginatedEventsResponse> {
    const query: QueryAnnouncementsEventsDto = {
      activeOnly: true,
      startDate: new Date().toISOString().split('T')[0],
      limit: parseInt(limit) || 5,
    };
    return this.announcementsEventsService.findEvents(query, user);
  }

  /**
   * @desc Get events for calendar view
   * @param month - The month to retrieve events for
   * @param year - The year to retrieve events for
   * @param user - The current user
   * @returns The calendar events
   */
  @Get('events/calendar')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get events for calendar view' })
  @ApiResponse({
    status: 200,
    type: PaginatedEventsResponse,
    description: 'Calendar events retrieved successfully',
  })
  @ApiQuery({ name: 'month', required: false, description: 'Month (1-12)', example: 11 })
  @ApiQuery({ name: 'year', required: false, description: 'Year', example: 2024 })
  async getCalendarEvents(
    @Query('month') month: string,
    @Query('year') year: string,
    @CurrentUser() user: any,
  ): Promise<PaginatedEventsResponse> {
    const currentDate = new Date();
    const targetMonth = month ? parseInt(month) : currentDate.getMonth() + 1;
    const targetYear = year ? parseInt(year) : currentDate.getFullYear();

    const startDate = new Date(targetYear, targetMonth - 1, 1);
    const endDate = new Date(targetYear, targetMonth, 0);

    const query: QueryAnnouncementsEventsDto = {
      startDate: startDate.toISOString().split('T')[0],
      endDate: endDate.toISOString().split('T')[0],
      activeOnly: true,
      limit: 100,
    };

    return this.announcementsEventsService.findEvents(query, user);
  }

  // ===============================
  // INTERACTIONS ENDPOINTS
  // ===============================

  /**
   * @desc Add comment to announcement
   * @param announcementId - The ID of the announcement
   * @param commentDto - The data for adding the comment
   * @param user - The current user
   * @returns The added comment
   */
  @Post('announcements/:id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add comment to announcement' })
  @ApiResponse({
    status: 201,
    description: 'Comment added successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  @ApiResponse({ status: 403, description: 'Forbidden - no access to this announcement' })
  async addAnnouncementComment(
    @Param('id') announcementId: string,
    @Body() commentDto: CreateCommentDto,
    @CurrentUser() user: any,
  ): Promise<any> {
    return this.announcementsEventsService.addComment(announcementId, undefined, commentDto, user);
  }

  /**
   * @desc Add comment to event
   * @param eventId - The ID of the event
   * @param commentDto - The data for adding the comment
   * @param user - The current user
   * @returns The added comment
   */
  @Post('events/:id/comments')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add comment to event' })
  @ApiResponse({
    status: 201,
    description: 'Comment added successfully',
  })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async addEventComment(
    @Param('id') eventId: string,
    @Body() commentDto: CreateCommentDto,
    @CurrentUser() user: any,
  ): Promise<any> {
    return this.announcementsEventsService.addComment(undefined, eventId, commentDto, user);
  }

  /**
   * @desc Add reaction to announcement
   * @param announcementId - The ID of the announcement
   * @param reactionDto - The data for adding the reaction
   * @param user - The current user
   * @returns The added reaction
   */
  @Post('announcements/:id/reactions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add reaction to announcement' })
  @ApiResponse({
    status: 201,
    description: 'Reaction added successfully',
  })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async addAnnouncementReaction(
    @Param('id') announcementId: string,
    @Body() reactionDto: CreateReactionDto,
    @CurrentUser() user: any,
  ): Promise<void> {
    return this.announcementsEventsService.addReaction(
      announcementId,
      undefined,
      reactionDto,
      user,
    );
  }

  /**
   * @desc Add reaction to event
   * @param eventId - The ID of the event
   * @param reactionDto - The data for adding the reaction
   * @param user - The current user
   * @returns The added reaction
   */
  @Post('events/:id/reactions')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Add reaction to event' })
  @ApiResponse({
    status: 201,
    description: 'Reaction added successfully',
  })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async addEventReaction(
    @Param('id') eventId: string,
    @Body() reactionDto: CreateReactionDto,
    @CurrentUser() user: any,
  ): Promise<void> {
    return this.announcementsEventsService.addReaction(undefined, eventId, reactionDto, user);
  }

  /**
   * @desc RSVP to event
   * @param eventId - The ID of the event
   * @param rsvpDto - The data for RSVPing to the event
   * @param user - The current user
   * @returns The RSVPed event
   */
  @Post('events/:id/rsvp')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'RSVP to event' })
  @ApiResponse({
    status: 200,
    description: 'RSVP submitted successfully',
  })
  @ApiResponse({ status: 404, description: 'Event not found or does not require RSVP' })
  @ApiResponse({ status: 400, description: 'RSVP deadline has passed' })
  async rsvpToEvent(
    @Param('id') eventId: string,
    @Body() rsvpDto: RsvpDto,
    @CurrentUser() user: any,
  ): Promise<void> {
    return this.announcementsEventsService.rsvpToEvent(eventId, rsvpDto, user);
  }

  // ===============================
  // DASHBOARD ENDPOINTS
  // ===============================

  /**
   * @desc Get announcements and events summary for dashboard
   * @param user - The current user
   * @returns The dashboard summary
   */
  @Get('dashboard/summary')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher'],
    //permissions: ['VIEW_ANNOUNCEMENTS_EVENTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get announcements and events summary for dashboard' })
  @ApiResponse({
    status: 200,
    description: 'Dashboard summary retrieved successfully',
    schema: {
      type: 'object',
      properties: {
        announcements: {
          type: 'object',
          properties: {
            total: { type: 'number' },
            published: { type: 'number' },
            drafts: { type: 'number' },
            urgent: { type: 'number' },
          },
        },
        events: {
          type: 'object',
          properties: {
            total: { type: 'number' },
            upcoming: { type: 'number' },
            thisMonth: { type: 'number' },
            requiringRsvp: { type: 'number' },
          },
        },
        interactions: {
          type: 'object',
          properties: {
            totalComments: { type: 'number' },
            totalReactions: { type: 'number' },
            pendingComments: { type: 'number' },
          },
        },
      },
    },
  })
  /**
   * @desc Get event by ID
   * @param id - The ID of the event
   * @param user - The current user
   * @returns The event
   */
  @Get('events/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin', 'Teacher', 'Student', 'Parent'],
    //permissions: ['VIEW_EVENTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Get event by ID' })
  @ApiResponse({
    status: 200,
    type: EventWithInteractionsEntity,
    description: 'Event retrieved successfully',
  })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async findOneEvent(
    @Param('id') id: string,
    @CurrentUser() user: any,
  ): Promise<EventWithInteractionsEntity> {
    return this.announcementsEventsService.findOneEvent(id, user);
  }

  /**
   * @desc Update event
   * @param id - The ID of the event
   * @param updateEventDto - The data for updating the event
   * @param user - The current user
   * @returns The updated event
   */
  @Patch('events/:id')
  @Auth({
    roles: ['Student', 'Parent'],
    //permissions: ['VIEW_EVENTS'],
    requireSchoolAccess: true,
  })
  @ApiOperation({ summary: 'Update event' })
  @ApiResponse({
    status: 200,
    type: EventEntity,
    description: 'Event updated successfully',
  })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async updateEvent(
    @Param('id') id: string,
    @Body() updateEventDto: UpdateEventDto,
    @CurrentUser() user: any,
  ): Promise<EventEntity> {
    return this.announcementsEventsService.updateEvent(id, updateEventDto, user);
  }

  /**
   * @desc Get dashboard summary
   * @param user - The current user
   * @returns The dashboard summary
   */
  async getDashboardSummary(@CurrentUser() user: any): Promise<any> {
    // Implementation would aggregate data from various sources
    return {
      announcements: {
        total: this.announcementsEventsService['announcements'].length,
        published: this.announcementsEventsService['announcements'].filter(
          (a: any) => a.status === 'Published',
        ).length,
        drafts: this.announcementsEventsService['announcements'].filter(
          (a: any) => a.status === 'Draft',
        ).length,
        urgent: this.announcementsEventsService['announcements'].filter(
          (a: any) => a.priority === 'Urgent',
        ).length,
      },
      events: {
        total: this.announcementsEventsService['events'].length,
        upcoming: this.announcementsEventsService['events'].filter(
          (e: any) => new Date(e.schedule.startDate) > new Date(),
        ).length,
        thisMonth: this.announcementsEventsService['events'].filter((e: any) => {
          const now = new Date();
          const eventDate = new Date(e.schedule.startDate);
          return (
            eventDate.getMonth() === now.getMonth() && eventDate.getFullYear() === now.getFullYear()
          );
        }).length,
        requiringRsvp: this.announcementsEventsService['events'].filter((e: any) => e.requireRsvp)
          .length,
      },
      interactions: {
        totalComments: this.announcementsEventsService['comments'].length,
        totalReactions: this.announcementsEventsService['reactions'].length,
        pendingComments: 0,
      },
    };
  }
}
