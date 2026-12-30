import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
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
import { Auth, CurrentSchool } from '../../platform/auth/decorators';
import {
  ExternalChannel,
  ExternalMessageOutboxService,
  ExternalMessageState,
} from './external-message-outbox.service';
import { ReminderSettingsService } from './reminder-settings.service';

class UpdateReminderSettingsDto {
  @IsOptional() @IsBoolean() absenceEnabled?: boolean;
  @IsOptional() @IsBoolean() feeEnabled?: boolean;
  @IsOptional() @IsString() absenceTime?: string;
  @IsOptional() @IsString() feeTime?: string;
  @IsOptional() @IsInt() @Min(0) @Max(60) feeDaysBefore?: number;
  @IsOptional() @IsInt() @Min(0) @Max(60) feeDaysAfter?: number;
  @IsOptional() @IsArray() @IsIn(['whatsapp', 'sms', 'email'], { each: true })
  channels?: ExternalChannel[];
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
  ) {}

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
