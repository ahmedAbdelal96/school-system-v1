import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { Auth, CurrentUser } from '../../../platform/auth/decorators';
import { SmsNotificationService } from '../services';

/**
 * SMS Controller
 *
 * Optional API for schools to get SMS notification data.
 * Schools use their own SMS provider to send messages.
 */
@ApiTags('SMS Notifications')
@Controller('sms')
export class SmsController {
  constructor(private readonly smsService: SmsNotificationService) {}

  @Get('announcements/:id/prepare')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Prepare SMS for emergency announcement',
    description:
      'Returns phone numbers and message content for SMS sending. School uses their own SMS provider.',
  })
  @ApiResponse({
    status: 200,
    description: 'SMS data prepared successfully',
    schema: {
      type: 'object',
      properties: {
        announcementId: { type: 'string' },
        title: { type: 'string' },
        titleAr: { type: 'string' },
        message: { type: 'string' },
        messageAr: { type: 'string' },
        priority: { type: 'string' },
        recipients: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              phone: { type: 'string' },
              name: { type: 'string' },
              nameAr: { type: 'string' },
              role: { type: 'string' },
              studentName: { type: 'string' },
            },
          },
        },
        totalRecipients: { type: 'number' },
      },
    },
  })
  @ApiResponse({ status: 400, description: 'SMS only available for Emergency announcements' })
  @ApiResponse({ status: 404, description: 'Announcement not found' })
  async prepareAnnouncementSms(@Param('id') announcementId: string, @CurrentUser() user: any) {
    return this.smsService.prepareAnnouncementSms(announcementId, user.schoolId);
  }

  @Get('events/:id/prepare')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Prepare SMS for event notification',
    description: 'Returns phone numbers and message content for event SMS.',
  })
  @ApiQuery({
    name: 'type',
    required: true,
    enum: ['reminder', 'cancellation', 'update'],
    description: 'Type of notification',
  })
  @ApiResponse({ status: 200, description: 'SMS data prepared successfully' })
  @ApiResponse({ status: 404, description: 'Event not found' })
  async prepareEventSms(
    @Param('id') eventId: string,
    @Query('type') type: 'reminder' | 'cancellation' | 'update',
    @CurrentUser() user: any,
  ) {
    return this.smsService.prepareEventSms(eventId, user.schoolId, type);
  }

  @Get('recipients/teachers')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Get teacher phone numbers',
    description: 'Returns list of teacher phone numbers for SMS notifications.',
  })
  async getTeacherPhoneNumbers(@CurrentUser() user: any) {
    return this.smsService.getTeacherPhoneNumbers(user.schoolId);
  }
}
