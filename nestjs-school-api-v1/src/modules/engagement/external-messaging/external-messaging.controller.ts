import { BadRequestException, Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { Auth, CurrentSchool, CurrentUser } from '../../platform/auth/decorators';
import { MessageSenderService } from '../../../shared/services/message-sender';
import { PARENT_TEMPLATES, templatePreview } from './parent-templates';
import {
  ExternalChannel,
  ExternalMessageOutboxService,
  ExternalMessageState,
} from './external-message-outbox.service';
import { ReminderSettingsService } from './reminder-settings.service';

class UpdateReminderSettingsDto {
  @IsOptional() @IsBoolean() absenceEnabled?: boolean;
  @IsOptional() @IsBoolean() feeEnabled?: boolean;
  @IsOptional() @IsBoolean() resultEnabled?: boolean;
  @IsOptional() @IsString() absenceTime?: string;
  @IsOptional() @IsString() feeTime?: string;
  @IsOptional() @IsInt() @Min(0) @Max(60) feeDaysBefore?: number;
  @IsOptional() @IsInt() @Min(0) @Max(60) feeDaysAfter?: number;
  @IsOptional() @IsArray() @IsIn(['whatsapp', 'sms', 'email'], { each: true })
  channels?: ExternalChannel[];
}

class TestSendDto {
  @IsIn(['whatsapp', 'sms', 'email']) channel!: ExternalChannel;
  @IsString() recipient!: string;
}

const ADMIN_ROLES = ['Superadmin', 'ITSupport', 'Admin'];

/**
 * School administration view of external delivery: what was sent, what is
 * pending/failed, and what could not be sent because no provider is
 * configured — plus the per-school reminder policy. Always school-scoped.
 */
@ApiTags('External Messaging')
@Controller('notifications/external')
@ApiBearerAuth()
export class ExternalMessagingController {
  constructor(
    private readonly outbox: ExternalMessageOutboxService,
    private readonly reminderSettings: ReminderSettingsService,
    private readonly messageSender: MessageSenderService,
  ) {}

  /**
   * One setup screen: honest per-channel state (ready / not configured with
   * the missing env-key names), the school's reminder policy, and the
   * Arabic templates ready for WhatsApp approval with previews.
   */
  @Get('channel-setup')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'تهيئة قناة تواصل ولي الأمر والقوالب العربية' })
  async channelSetup(@CurrentSchool() schoolId: string) {
    return {
      channels: this.messageSender.channelStatus(),
      settings: await this.reminderSettings.get(schoolId),
      templates: PARENT_TEMPLATES.map((t) => ({ ...t, previewAr: templatePreview(t) })),
    };
  }

  /** Send one test message to the admin's own number/email, honestly. */
  @Post('test-send')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'رسالة اختبار لرقم المدير نفسه' })
  async testSend(
    @CurrentSchool() schoolId: string,
    @CurrentUser() user: any,
    @Body() dto: TestSendDto,
  ) {
    const recipient = dto.recipient?.trim();
    if (!recipient) throw new BadRequestException('أدخل رقم هاتفك أو بريدك لرسالة الاختبار');
    if (dto.channel === 'email' && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(recipient)) {
      throw new BadRequestException('صيغة البريد الإلكتروني غير صحيحة');
    }
    if (dto.channel !== 'email' && !/^\+?[0-9]{8,15}$/.test(recipient.replace(/[\s-]/g, ''))) {
      throw new BadRequestException('رقم الهاتف يجب أن يكون بكود الدولة، مثال +2010xxxxxxxx');
    }
    const queued = await this.outbox.enqueue({
      schoolId,
      channel: dto.channel,
      recipient,
      recipientUserId: user?.id,
      recipientName: user?.fullName || user?.nameAr || 'مدير المدرسة',
      kind: 'test-send',
      subject: 'رسالة اختبار - قناة ولي الأمر',
      body: 'رسالة اختبار من منصة المدرسة: قناة تواصل ولي الأمر تعمل على هذا الرقم.',
      dedupeKey: `test:${schoolId}:${dto.channel}:${recipient}:${Date.now()}`,
    });
    return this.outbox.processOne(schoolId, queued.id);
  }


  @Get('outbox')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'حالة إرسال الرسائل الخارجية للمدرسة' })
  async listOutbox(
    @CurrentSchool() schoolId: string,
    @Query('state') state?: ExternalMessageState,
    @Query('channel') channel?: ExternalChannel,
    @Query('limit') limit?: string,
  ) {
    return this.outbox.listForSchool(schoolId, {
      state,
      channel,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Post('outbox/:id/retry')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'إعادة محاولة إرسال رسالة خارجية' })
  async retry(@CurrentSchool() schoolId: string, @Param('id') id: string) {
    return this.outbox.retryForSchool(schoolId, id);
  }

  @Get('reminder-settings')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'إعدادات تنبيه الغياب وتذكير الرسوم' })
  async getReminderSettings(@CurrentSchool() schoolId: string) {
    return this.reminderSettings.get(schoolId);
  }

  @Patch('reminder-settings')
  @Auth({ roles: ADMIN_ROLES, requireSchoolAccess: true })
  @ApiOperation({ summary: 'تحديث إعدادات تنبيه الغياب وتذكير الرسوم' })
  async updateReminderSettings(
    @CurrentSchool() schoolId: string,
    @Body() dto: UpdateReminderSettingsDto,
  ) {
    return this.reminderSettings.update(schoolId, dto);
  }
}
