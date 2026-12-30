import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import type { ExternalChannel } from './external-message-outbox.service';

export interface ReminderSettings {
  absenceEnabled: boolean;
  feeEnabled: boolean;
  resultEnabled: boolean;
  /** Local school time HH:mm when the absence sweep runs. */
  absenceTime: string;
  /** Local school time HH:mm when the fee sweep runs. */
  feeTime: string;
  feeDaysBefore: number;
  feeDaysAfter: number;
  /** Preferred channel order; school channel policy still gates sms/email. */
  channels: ExternalChannel[];
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  absenceEnabled: true,
  feeEnabled: true,
  resultEnabled: true,
  absenceTime: '08:30',
  feeTime: '09:00',
  feeDaysBefore: 3,
  feeDaysAfter: 1,
  channels: ['whatsapp', 'sms', 'email'],
};

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const CHANNELS: ExternalChannel[] = ['whatsapp', 'sms', 'email'];

/**
 * Per-school reminder policy in school_reminder_settings (migration
 * 20261230020000). Absent row = documented defaults, so a school works
 * without setup and can tune timing/channels from one settings screen.
 */
@Injectable()
export class ReminderSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
  ) {}

  async get(schoolId: string): Promise<ReminderSettings> {
    const rows = await this.tenantContext.runAsSystem(() =>
      this.prisma.$queryRawUnsafe<any[]>(
        `SELECT absence_enabled AS "absenceEnabled", fee_enabled AS "feeEnabled",
                COALESCE(result_enabled, TRUE) AS "resultEnabled",
                absence_time AS "absenceTime", fee_time AS "feeTime",
                fee_days_before AS "feeDaysBefore", fee_days_after AS "feeDaysAfter",
                channels
         FROM school_reminder_settings WHERE school_id = $1::uuid`,
        schoolId,
      ),
    );
    if (!rows.length) return { ...DEFAULT_REMINDER_SETTINGS };
    const row = rows[0];
    return {
      absenceEnabled: row.absenceEnabled,
      feeEnabled: row.feeEnabled,
      resultEnabled: row.resultEnabled ?? true,
      absenceTime: row.absenceTime,
      feeTime: row.feeTime,
      feeDaysBefore: row.feeDaysBefore,
      feeDaysAfter: row.feeDaysAfter,
      channels: (row.channels ?? []).filter((c: string) =>
        CHANNELS.includes(c as ExternalChannel),
      ),
    };
  }

  async update(
    schoolId: string,
    patch: Partial<ReminderSettings>,
  ): Promise<ReminderSettings> {
    const next = { ...(await this.get(schoolId)), ...patch };
    if (!TIME_PATTERN.test(next.absenceTime) || !TIME_PATTERN.test(next.feeTime)) {
      throw new BadRequestException('وقت التذكير يجب أن يكون بصيغة HH:mm');
    }
    for (const days of [next.feeDaysBefore, next.feeDaysAfter]) {
      if (!Number.isInteger(days) || days < 0 || days > 60) {
        throw new BadRequestException('عدد أيام تذكير الرسوم يجب أن يكون بين 0 و60');
      }
    }
    next.channels = [...new Set(next.channels)].filter((c) => CHANNELS.includes(c));
    if (!next.channels.length) {
      throw new BadRequestException('اختر قناة إرسال واحدة على الأقل');
    }
    await this.tenantContext.runAsSystem(() =>
      this.prisma.$executeRawUnsafe(
        `INSERT INTO school_reminder_settings
           (school_id, absence_enabled, fee_enabled, result_enabled, absence_time, fee_time,
            fee_days_before, fee_days_after, channels, updated_at)
         VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, $8, $9::text[], NOW())
         ON CONFLICT (school_id) DO UPDATE SET
           absence_enabled = EXCLUDED.absence_enabled,
           fee_enabled = EXCLUDED.fee_enabled,
           result_enabled = EXCLUDED.result_enabled,
           absence_time = EXCLUDED.absence_time,
           fee_time = EXCLUDED.fee_time,
           fee_days_before = EXCLUDED.fee_days_before,
           fee_days_after = EXCLUDED.fee_days_after,
           channels = EXCLUDED.channels,
           updated_at = NOW()`,
        schoolId,
        next.absenceEnabled,
        next.feeEnabled,
        next.resultEnabled,
        next.absenceTime,
        next.feeTime,
        next.feeDaysBefore,
        next.feeDaysAfter,
        next.channels,
      ),
    );
    return next;
  }
}
