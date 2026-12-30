import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Query,
  Param,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';

import { NotificationService } from './services/notification.service';
import { NotificationQueryService } from './services/notification-query.service';
import { NotificationSenderService } from './services/notification-sender.service';
import { NotificationTemplateService } from './services/notification-template.service';
import { NotificationPolicyService } from './services/notification-policy.service';
import { NotificationPolicyDto } from './dto/notification-policy.dto';
import {
  SendNotificationDto,
  BulkSendNotificationDto,
  QueryNotificationsDto,
  QueryNotificationRecipientsDto,
  CreateNotificationTemplateDto,
  UpdateNotificationTemplateDto,
  QueryNotificationTemplatesDto,
} from './dto';
import {
  NotificationEntity,
  PaginatedNotificationsResponse,
  PaginatedNotificationRecipientsResponse,
  NotificationTemplateEntity,
  PaginatedNotificationTemplatesResponse,
} from './entities';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';

@ApiTags('Notifications')
@Controller('notifications')
@ApiBearerAuth()
export class NotificationsController {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly queryService: NotificationQueryService,
    private readonly senderService: NotificationSenderService,
    private readonly templateService: NotificationTemplateService,
    private readonly policyService: NotificationPolicyService,
  ) {}

  @Get('channel-settings')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  async getChannelSettings(@CurrentSchool() schoolId: string) {
    return this.policyService.get(schoolId);
  }

  @Patch('channel-settings')
  @Auth({ roles: ['Superadmin', 'ITSupport', 'Admin'], requireSchoolAccess: true })
  async updateChannelSettings(@CurrentSchool() schoolId: string, @Body() dto: NotificationPolicyDto) {
    return this.policyService.update(schoolId, {
      notificationInAppEnabled: dto.notificationInAppEnabled,
      notificationPushEnabled: dto.notificationPushEnabled,
      notificationEmailEnabled: dto.notificationEmailEnabled,
      notificationSmsEnabled: dto.notificationSmsEnabled,
    });
  }

  // =========================================================================
  // USER NOTIFICATIONS APIs (All authenticated users)
  // =========================================================================

  @Get()
  @Auth({
    roles: [
      'Superadmin',
      'ITSupport',
      'Admin',
      'Teacher',
      'Student',
      'Parent',
      'Accountant',
      'Driver',
      'BusDriver',
      'Receptionist',
      'Manager',
      'HR',
      'Librarian',
      'Nurse',
      'CafeteriaStaff',
      'Counselor',
      'Security',
      'Staff',
      'Auditor',
      'ITSchool',
      'Other',
    ],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'الحصول على إشعارات المستخدم',
    description: 'يسترجع قائمة إشعارات المستخدم الحالي مع إمكانية التصفية والترقيم',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم استرجاع الإشعارات بنجاح',
    type: PaginatedNotificationsResponse,
  })
  async findUserNotifications(
    @CurrentUser('id') userId: string,
    @Query() query: QueryNotificationsDto,
  ): Promise<PaginatedNotificationsResponse> {
    return this.queryService.findUserNotifications(userId, query);
  }

  @Get('unread-count')
  @Auth({
    roles: [
      'Superadmin',
      'ITSupport',
      'Admin',
      'Teacher',
      'Student',
      'Parent',
      'Accountant',
      'Driver',
      'BusDriver',
      'Receptionist',
      'Manager',
      'HR',
      'Librarian',
      'Nurse',
      'CafeteriaStaff',
      'Counselor',
      'Security',
      'Staff',
      'Auditor',
      'ITSchool',
      'Other',
    ],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'الحصول على عدد الإشعارات غير المقروءة',
    description: 'يسترجع عدد الإشعارات غير المقروءة للمستخدم الحالي',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم استرجاع العدد بنجاح',
    schema: {
      type: 'object',
      properties: {
        count: { type: 'number', example: 3 },
      },
    },
  })
  async getUnreadCount(@CurrentUser('id') userId: string): Promise<{ count: number }> {
    const count = await this.queryService.getUnreadCount(userId);
    return { count };
  }

  @Put(':id/read')
  @Auth({
    roles: [
      'Superadmin',
      'ITSupport',
      'Admin',
      'Teacher',
      'Student',
      'Parent',
      'Accountant',
      'Driver',
      'BusDriver',
      'Receptionist',
      'Manager',
      'HR',
      'Librarian',
      'Nurse',
      'CafeteriaStaff',
      'Counselor',
      'Security',
      'Staff',
      'Auditor',
      'ITSchool',
      'Other',
    ],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'تحديد إشعار كمقروء',
    description: 'يحدد إشعار محدد كمقروء للمستخدم الحالي',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم تحديد الإشعار كمقروء بنجاح',
    type: NotificationEntity,
  })
  async markAsRead(
    @Param('id') notificationId: string,
    @CurrentUser('id') userId: string,
  ): Promise<NotificationEntity> {
    const notification = await this.notificationService.markAsRead(notificationId, userId);
    await this.queryService.invalidateUnreadCountCache(userId);
    return notification;
  }

  @Put('mark-all-read')
  @Auth({
    roles: [
      'Superadmin',
      'ITSupport',
      'Admin',
      'Teacher',
      'Student',
      'Parent',
      'Accountant',
      'Driver',
      'BusDriver',
      'Receptionist',
      'Manager',
      'HR',
      'Librarian',
      'Nurse',
      'CafeteriaStaff',
      'Counselor',
      'Security',
      'Staff',
      'Auditor',
      'ITSchool',
      'Other',
    ],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'تحديد جميع الإشعارات كمقروءة',
    description: 'يحدد جميع إشعارات المستخدم الحالي كمقروءة',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم تحديد جميع الإشعارات كمقروءة بنجاح',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        count: { type: 'number', example: 5 },
      },
    },
  })
  async markAllAsRead(
    @CurrentUser('id') userId: string,
  ): Promise<{ message: string; count: number }> {
    const count = await this.notificationService.markAllAsRead(userId);
    await this.queryService.invalidateUnreadCountCache(userId);
    return { message: 'All notifications marked as read', count };
  }

  @Delete(':id')
  @Auth({
    roles: [
      'Superadmin',
      'ITSupport',
      'Admin',
      'Teacher',
      'Student',
      'Parent',
      'Accountant',
      'Driver',
      'BusDriver',
      'Receptionist',
      'Manager',
      'HR',
      'Librarian',
      'Nurse',
      'CafeteriaStaff',
      'Counselor',
      'Security',
      'Staff',
      'Auditor',
      'ITSchool',
      'Other',
    ],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'حذف إشعار',
    description: 'يحذف إشعار محدد للمستخدم الحالي',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'تم حذف الإشعار بنجاح',
  })
  async delete(
    @Param('id') notificationId: string,
    @CurrentUser('id') userId: string,
  ): Promise<void> {
    await this.notificationService.delete(notificationId, userId);
    await this.queryService.invalidateUnreadCountCache(userId);
  }

  // =========================================================================
  // ADMIN/SYSTEM APIs (Admin only)
  // =========================================================================

  @Get('recipients')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'Search notification recipients',
    description: 'Server-side recipient targeting for operational notification send workflow',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'Recipients retrieved successfully',
    type: PaginatedNotificationRecipientsResponse,
  })
  async findRecipients(
    @Query() query: QueryNotificationRecipientsDto,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<PaginatedNotificationRecipientsResponse> {
    return this.queryService.findRecipients(query, currentUser);
  }

  @Post('send')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إرسال إشعار لمستخدم',
    description: 'يرسل إشعار لمستخدم محدد',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم إرسال الإشعار بنجاح',
    type: NotificationEntity,
  })
  async sendNotification(
    @Body() sendDto: SendNotificationDto,
    @CurrentSchool() schoolId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<NotificationEntity> {
    return this.senderService.send(
      {
        ...sendDto,
        idempotencyKey: sendDto.idempotencyKey ?? idempotencyKey,
      },
      { schoolId },
    );
  }

  @Post('bulk-send')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إرسال إشعار جماعي',
    description: 'يرسل إشعار لعدة مستخدمين في نفس الوقت',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم إرسال الإشعارات بنجاح',
    schema: {
      type: 'object',
      properties: {
        message: { type: 'string' },
        count: { type: 'number', example: 10 },
      },
    },
  })
  async bulkSendNotifications(
    @Body() bulkDto: BulkSendNotificationDto,
    @CurrentSchool() schoolId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<{ message: string; count: number }> {
    const notifications = await this.senderService.bulkSend(
      {
        ...bulkDto,
        idempotencyKey: bulkDto.idempotencyKey ?? idempotencyKey,
      },
      { schoolId },
    );
    return {
      message: 'Notifications sent successfully',
      count: notifications.length,
    };
  }

  @Post('schedule')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'جدولة إشعار',
    description: 'يجدول إشعار للإرسال في وقت محدد',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم جدولة الإشعار بنجاح',
    type: NotificationEntity,
  })
  async scheduleNotification(
    @Body() body: SendNotificationDto & { scheduledFor: string },
    @CurrentSchool() schoolId: string,
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<NotificationEntity> {
    return this.senderService.schedule(
      {
        ...body,
        idempotencyKey: body.idempotencyKey ?? idempotencyKey,
      },
      new Date(body.scheduledFor),
      { schoolId },
    );
  }

  // =========================================================================
  // UTILITY ENDPOINTS
  // =========================================================================

  @Post('test')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إرسال إشعار تجريبي',
    description: 'يرسل إشعار تجريبي للمستخدم الحالي',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم إرسال الإشعار التجريبي بنجاح',
    type: NotificationEntity,
  })
  async sendTestNotification(
    @CurrentUser() currentUser: { id: string; schoolId?: string },
  ): Promise<NotificationEntity> {
    return this.senderService.notifyUser(
      currentUser.id,
      'System',
      'إشعار تجريبي',
      'هذا إشعار تجريبي للتحقق من عمل النظام',
      {
        priority: 'Low',
        titleAr: 'Test Notification',
        actionUrl: '/notifications',
      },
    );
  }

  // =========================================================================
  // TEMPLATE MANAGEMENT APIs
  // =========================================================================

  @Post('templates')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إنشاء قالب إشعار جديد',
    description: 'إنشاء قالب إشعار قابل للإعادة للمدرسة أو النظام',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم إنشاء القالب بنجاح',
    type: NotificationTemplateEntity,
  })
  async createTemplate(
    @Body() createDto: CreateNotificationTemplateDto,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<NotificationTemplateEntity> {
    return this.templateService.create(createDto, currentUser);
  }

  @Get('templates')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'الحصول على قوالب الإشعارات',
    description: 'يسترجع قائمة قوالب الإشعارات المتاحة للمدرسة أو النظام',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم استرجاع القوالب بنجاح',
    type: PaginatedNotificationTemplatesResponse,
  })
  async findTemplates(
    @Query() query: QueryNotificationTemplatesDto,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<PaginatedNotificationTemplatesResponse> {
    return this.queryService.findTemplates(query, currentUser);
  }

  @Get('templates/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'الحصول على قالب محدد',
    description: 'يسترجع قالب إشعار محدد',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم استرجاع القالب بنجاح',
    type: NotificationTemplateEntity,
  })
  async findTemplateById(
    @Param('id') templateId: string,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<NotificationTemplateEntity | null> {
    return this.queryService.findTemplateById(templateId, currentUser);
  }

  @Put('templates/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'تحديث قالب إشعار',
    description: 'تحديث قالب إشعار موجود',
  })
  @ApiResponse({
    status: HttpStatus.OK,
    description: 'تم تحديث القالب بنجاح',
    type: NotificationTemplateEntity,
  })
  async updateTemplate(
    @Param('id') templateId: string,
    @Body() updateDto: UpdateNotificationTemplateDto,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<NotificationTemplateEntity> {
    return this.templateService.update(templateId, updateDto, currentUser);
  }

  @Delete('templates/:id')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'حذف قالب إشعار',
    description: 'حذف قالب إشعار محدد',
  })
  @ApiResponse({
    status: HttpStatus.NO_CONTENT,
    description: 'تم حذف القالب بنجاح',
  })
  async deleteTemplate(
    @Param('id') templateId: string,
    @CurrentUser() currentUser: { schoolId?: string },
  ): Promise<void> {
    await this.templateService.delete(templateId, currentUser);
  }

  @Post('templates/:id/send')
  @Auth({
    roles: ['Superadmin', 'ITSupport', 'Admin'],
    requireSchoolAccess: true,
  })
  @ApiOperation({
    summary: 'إرسال إشعار من قالب',
    description: 'إرسال إشعار لمستخدم باستخدام قالب محدد مع استبدال المتغيرات',
  })
  @ApiResponse({
    status: HttpStatus.CREATED,
    description: 'تم إرسال الإشعار من القالب بنجاح',
    type: NotificationEntity,
  })
  async sendFromTemplate(
    @Param('id') templateId: string,
    @Body() body: { userId: string; variables?: Record<string, any> },
    @CurrentUser() currentUser: { schoolId?: string },
    @Headers('x-idempotency-key') idempotencyKey?: string,
  ): Promise<NotificationEntity> {
    return this.senderService.sendFromTemplate(
      templateId,
      body.userId,
      body.variables || {},
      currentUser,
      idempotencyKey,
    );
  }
}
