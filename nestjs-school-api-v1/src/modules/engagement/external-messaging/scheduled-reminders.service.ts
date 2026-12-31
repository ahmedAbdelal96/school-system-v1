import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../database/prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { obligationsSql } from '../../../common/finance/finance-definitions';
import { TenantContextService } from '../../../common/tenant/tenant-context.service';
import { NotificationPolicyService } from '../notifications/services/notification-policy.service';
import {
  ExternalChannel,
  ExternalMessageOutboxService,
} from './external-message-outbox.service';
import { ReminderSettings, ReminderSettingsService } from './reminder-settings.service';
import { parentTemplate, renderTemplate, templateParams } from './parent-templates';

export interface ReminderRunSummary {
  enqueued: number;
  duplicates: number;
  skippedNoRecipient: number;
  skippedNoChannel: number;
}

const emptySummary = (): ReminderRunSummary => ({
  enqueued: 0,
  duplicates: 0,
  skippedNoRecipient: 0,
  skippedNoChannel: 0,
});

const addDays = (dateStr: string, days: number): string => {
  const date = new Date(`${dateStr}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const dbDate = (dateStr: string) => new Date(`${dateStr}T00:00:00.000Z`);

/** Local date/time parts for a school timezone. */
export function localParts(now: Date, timeZone: string): { date: string; time: string; weekday: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'long',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${get('hour')}:${get('minute')}`,
    weekday: get('weekday'),
  };
}

/**
 * Scheduled parent communication. A one-minute repeatable job calls tick();
 * each school's timezone, working days, reminder timing and channel order
 * decide what runs. Enqueueing is idempotent per business event, so tick
 * may run repeatedly (or on several instances) without duplicate messages.
 * Existing per-school notification policy still gates sms/email channels.
 */
@Injectable()
export class ScheduledRemindersService {
  private readonly logger = new Logger(ScheduledRemindersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly outbox: ExternalMessageOutboxService,
    private readonly reminderSettings: ReminderSettingsService,
    private readonly policy: NotificationPolicyService,
  ) {}

  async tick(now = new Date()): Promise<{ schools: number; absence: number; fees: number }> {
    return this.tenantContext.runAsSystem(async () => {
      const schools = await this.prisma.schoolSettings.findMany({
        select: { schoolId: true, timezone: true, workingDays: true },
      });
      let absence = 0;
      let fees = 0;
      for (const school of schools) {
        try {
          const settings = await this.reminderSettings.get(school.schoolId);
          const local = localParts(now, school.timezone || 'Asia/Riyadh');
          const isWorkingDay =
            !school.workingDays?.length || school.workingDays.includes(local.weekday);
          if (settings.absenceEnabled && isWorkingDay && local.time >= settings.absenceTime) {
            absence += (await this.runAbsenceAlerts(school.schoolId, local.date, settings)).enqueued;
          }
          if (settings.feeEnabled && local.time >= settings.feeTime) {
            fees += (await this.runFeeReminders(school.schoolId, local.date, settings)).enqueued;
          }
        } catch (error: any) {
          this.logger.warn(`Reminder tick failed for school ${school.schoolId}: ${error.message}`);
        }
      }
      // Deliver whatever is due (including retries) in the same tick.
      await this.outbox.processDue();
      return { schools: schools.length, absence, fees };
    });
  }

  async runAbsenceAlerts(
    schoolId: string,
    dateStr: string,
    settings?: ReminderSettings,
  ): Promise<ReminderRunSummary> {
    const summary = emptySummary();
    return this.tenantContext.runAsSystem(async () => {
      const effective = settings ?? (await this.reminderSettings.get(schoolId));
      if (!effective.absenceEnabled) return summary;
      const absences = await this.prisma.attendance.findMany({
        where: {
          schoolId,
          status: 'Absent',
          isDeleted: false,
          OR: [
            { attendanceDate: dbDate(dateStr) },
            {
              attendanceDate: null,
              timestamp: { gte: dbDate(dateStr), lt: dbDate(addDays(dateStr, 1)) },
            },
          ],
        },
        select: { id: true, studentId: true },
        take: 2000,
      });
      if (!absences.length) return summary;
      const [school, parentsByStudent, studentNames] = await Promise.all([
        this.prisma.schools.findUnique({ where: { id: schoolId }, select: { nameAr: true, name: true } }),
        this.parentsForStudents(schoolId, [...new Set(absences.map((a) => a.studentId))]),
        this.studentNames(schoolId, [...new Set(absences.map((a) => a.studentId))]),
      ]);
      const schoolName = school?.nameAr || school?.name || 'المدرسة';
      for (const absence of absences) {
        const parents = parentsByStudent.get(absence.studentId) ?? [];
        if (!parents.length) {
          summary.skippedNoRecipient++;
          continue;
        }
        for (const parent of parents) {
          const picked = await this.pickChannel(schoolId, effective, parent);
          if (!picked) {
            summary.skippedNoChannel++;
            continue;
          }
          const template = parentTemplate('absence-alert');
          const values = {
            studentName: studentNames.get(absence.studentId) ?? '',
            schoolName,
            date: dateStr,
          };
          const result = await this.outbox.enqueue({
            schoolId,
            channel: picked.channel,
            recipient: picked.recipient,
            recipientUserId: parent.id,
            kind: 'absence-alert',
            subject: `تنبيه غياب - ${schoolName}`,
            body: renderTemplate(template, values),
            templateName: picked.channel === 'whatsapp' ? template.whatsappName : undefined,
            templateParams: picked.channel === 'whatsapp' ? templateParams(template, values) : undefined,
            dedupeKey: `absence:${absence.id}:${parent.id}:${picked.channel}`,
          });
          if (result.created) summary.enqueued++;
          else summary.duplicates++;
        }
      }
      return summary;
    });
  }

  async runFeeReminders(
    schoolId: string,
    dateStr: string,
    settings?: ReminderSettings,
  ): Promise<ReminderRunSummary> {
    const summary = emptySummary();
    return this.tenantContext.runAsSystem(async () => {
      const effective = settings ?? (await this.reminderSettings.get(schoolId));
      if (!effective.feeEnabled) return summary;
      const stages = [
        { stage: 'before', dueDate: addDays(dateStr, effective.feeDaysBefore) },
        { stage: 'after', dueDate: addDays(dateStr, -effective.feeDaysAfter) },
      ];
      // Remind on the obligation actually due on the stage date (the
      // installment balance), never the whole invoice balance.
      const stageDates = stages.map((stage) => stage.dueDate);
      const obligationRows: any[] = await this.prisma.$queryRaw(Prisma.sql`
        SELECT o."invoiceId", o."studentId", o."dueDate", SUM(o.amount) AS amount
        FROM (${obligationsSql({ schoolId })}) o
        JOIN "fee_invoices" fi ON fi."_id" = o."invoiceId" AND fi."isClosed" = false
        WHERE o."dueDate" IN (${Prisma.join(stageDates.map((d) => Prisma.sql`${dbDate(d)}::date`))})
        GROUP BY o."invoiceId", o."studentId", o."dueDate"
        LIMIT 2000`);
      const invoiceRows = obligationRows.length
        ? await this.prisma.feeInvoices.findMany({
            where: { id: { in: obligationRows.map((r) => r.invoiceId) }, schoolId },
            select: { id: true, invoiceNumber: true, currency: true },
          })
        : [];
      const invoiceById = new Map(invoiceRows.map((i: any) => [i.id, i]));
      const invoices = obligationRows.map((row) => ({
        id: row.invoiceId,
        studentId: row.studentId,
        invoiceNumber: invoiceById.get(row.invoiceId)?.invoiceNumber ?? '',
        currency: invoiceById.get(row.invoiceId)?.currency ?? null,
        balanceAmount: row.amount,
        dueDate: new Date(row.dueDate),
      }));
      if (!invoices.length) return summary;
      const [school, parentsByStudent, studentNames] = await Promise.all([
        this.prisma.schools.findUnique({ where: { id: schoolId }, select: { nameAr: true, name: true } }),
        this.parentsForStudents(schoolId, [...new Set(invoices.map((i) => i.studentId))]),
        this.studentNames(schoolId, [...new Set(invoices.map((i) => i.studentId))]),
      ]);
      const schoolName = school?.nameAr || school?.name || 'المدرسة';
      for (const invoice of invoices) {
        const dueDateStr = invoice.dueDate.toISOString().slice(0, 10);
        const stage = stages.find((s) => s.dueDate === dueDateStr)?.stage ?? 'due';
        const parents = parentsByStudent.get(invoice.studentId) ?? [];
        if (!parents.length) {
          summary.skippedNoRecipient++;
          continue;
        }
        for (const parent of parents) {
          const picked = await this.pickChannel(schoolId, effective, parent);
          if (!picked) {
            summary.skippedNoChannel++;
            continue;
          }
          const amount = Number(invoice.balanceAmount).toFixed(2);
          const template = parentTemplate('fee-reminder');
          const values = {
            schoolName,
            amount,
            currency: invoice.currency ?? '',
            studentName: studentNames.get(invoice.studentId) ?? '',
            invoiceNumber: invoice.invoiceNumber,
            dueDate: dueDateStr,
          };
          const result = await this.outbox.enqueue({
            schoolId,
            channel: picked.channel,
            recipient: picked.recipient,
            recipientUserId: parent.id,
            kind: 'fee-reminder',
            subject: `تذكير رسوم - ${schoolName}`,
            body: renderTemplate(template, values),
            templateName: picked.channel === 'whatsapp' ? template.whatsappName : undefined,
            templateParams: picked.channel === 'whatsapp' ? templateParams(template, values) : undefined,
            dedupeKey: `fee:${invoice.id}:${stage}:${dueDateStr}:${parent.id}:${picked.channel}`,
          });
          if (result.created) summary.enqueued++;
          else summary.duplicates++;
        }
      }
      return summary;
    });
  }

  /**
   * Published result reaches parents automatically on the school's first
   * usable channel. Dedupe per grade+parent+channel: republishing or a
   * repeated handler call never sends twice.
   */
  async notifyResultPublished(input: {
    schoolId: string;
    studentId: string;
    studentName: string;
    subjectName: string;
    gradeType: string;
    scoreText: string;
    gradeId: string;
  }): Promise<ReminderRunSummary> {
    const summary = emptySummary();
    return this.tenantContext.runAsSystem(async () => {
      const settings = await this.reminderSettings.get(input.schoolId);
      if (!settings.resultEnabled) return summary;
      const [school, parentsByStudent] = await Promise.all([
        this.prisma.schools.findUnique({
          where: { id: input.schoolId },
          select: { nameAr: true, name: true },
        }),
        this.parentsForStudents(input.schoolId, [input.studentId]),
      ]);
      const schoolName = school?.nameAr || school?.name || 'المدرسة';
      const parents = parentsByStudent.get(input.studentId) ?? [];
      if (!parents.length) {
        summary.skippedNoRecipient++;
        return summary;
      }
      const template = parentTemplate('result-published');
      const values = {
        studentName: input.studentName,
        subjectName: input.subjectName,
        gradeType: input.gradeType,
        schoolName,
        score: input.scoreText,
      };
      for (const parent of parents) {
        const picked = await this.pickChannel(input.schoolId, settings, parent);
        if (!picked) {
          summary.skippedNoChannel++;
          continue;
        }
        const result = await this.outbox.enqueue({
          schoolId: input.schoolId,
          channel: picked.channel,
          recipient: picked.recipient,
          recipientUserId: parent.id,
          kind: 'result-published',
          subject: `نتيجة منشورة - ${schoolName}`,
          body: renderTemplate(template, values),
          templateName: picked.channel === 'whatsapp' ? template.whatsappName : undefined,
          templateParams:
            picked.channel === 'whatsapp' ? templateParams(template, values) : undefined,
          dedupeKey: `result:${input.gradeId}:${parent.id}:${picked.channel}`,
        });
        if (result.created) summary.enqueued++;
        else summary.duplicates++;
      }
      return summary;
    });
  }

  /** First usable channel in the school's preferred order, policy-gated. */
  private async pickChannel(
    schoolId: string,
    settings: ReminderSettings,
    parent: { phone: string | null; email: string | null },
  ): Promise<{ channel: ExternalChannel; recipient: string } | null> {
    const policy = await this.policy.get(schoolId).catch(() => null);
    for (const channel of settings.channels) {
      if (channel === 'sms' && policy && !policy.notificationSmsEnabled) continue;
      if (channel === 'email' && policy && !policy.notificationEmailEnabled) continue;
      // WhatsApp has no legacy policy toggle; including it in the school's
      // reminder channels is the school's explicit opt-in.
      const recipient = channel === 'email' ? parent.email : parent.phone;
      if (recipient) return { channel, recipient };
    }
    return null;
  }

  private async parentsForStudents(schoolId: string, studentIds: string[]) {
    const links = await this.prisma.parentStudents.findMany({
      where: { schoolId, studentId: { in: studentIds }, parentId: { not: null } },
      select: { studentId: true, parentId: true },
    });
    const parentIds = [...new Set(links.map((l) => l.parentId!))];
    const users = parentIds.length
      ? await this.prisma.users.findMany({
          where: { id: { in: parentIds }, schoolId, status: 'Active', isDeleted: false },
          select: { id: true, phone: true, email: true },
        })
      : [];
    const byId = new Map(users.map((u) => [u.id, u]));
    const result = new Map<string, { id: string; phone: string | null; email: string | null }[]>();
    for (const link of links) {
      const user = byId.get(link.parentId!);
      if (!user || !link.studentId) continue;
      const list = result.get(link.studentId) ?? [];
      if (!list.some((p) => p.id === user.id)) list.push(user);
      result.set(link.studentId, list);
    }
    return result;
  }

  private async studentNames(schoolId: string, studentIds: string[]) {
    const students = await this.prisma.students.findMany({
      where: { id: { in: studentIds }, schoolId },
      select: { id: true, users: { select: { fullName: true, nameAr: true } } },
    });
    return new Map(
      students.map((s) => [s.id, s.users?.nameAr || s.users?.fullName || '']),
    );
  }
}
