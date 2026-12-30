import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { MessageStatus } from '../../src/shared/services/message-sender';
import { ExternalMessageOutboxService } from '../../src/modules/engagement/external-messaging/external-message-outbox.service';
import { ReminderSettingsService } from '../../src/modules/engagement/external-messaging/reminder-settings.service';
import { ScheduledRemindersService } from '../../src/modules/engagement/external-messaging/scheduled-reminders.service';
import { NotificationPolicyService } from '../../src/modules/engagement/notifications/services/notification-policy.service';

/**
 * External messaging proof on a local test database:
 * absence + fee reminders enqueue once (dedupe), a disabled provider lands
 * in NotConfigured (never sent), and school A cannot see/retry school B rows.
 *
 *   RUN_EXTERNAL_MESSAGING_TEST=true DATABASE_URL=postgresql://.../school_test
 */
const run = process.env.RUN_EXTERNAL_MESSAGING_TEST === 'true' ? describe : describe.skip;

run('External messaging outbox + scheduled reminders', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const sender = {
    sendSms: jest.fn().mockResolvedValue({
      status: MessageStatus.NOT_CONFIGURED,
      error: 'SMS provider is not enabled (SMS_ENABLED)',
    }),
    sendEmail: jest.fn().mockResolvedValue({
      status: MessageStatus.NOT_CONFIGURED,
      error: 'Email provider is not enabled (EMAIL_ENABLED)',
    }),
    sendWhatsApp: jest.fn().mockResolvedValue({
      status: MessageStatus.NOT_CONFIGURED,
      error: 'WhatsApp provider is not enabled (WHATSAPP_ENABLED)',
    }),
  };
  const outbox = new ExternalMessageOutboxService(prisma, tenantContext, sender as any);
  const reminderSettings = new ReminderSettingsService(prisma, tenantContext);
  const reminders = new ScheduledRemindersService(
    prisma,
    tenantContext,
    outbox,
    reminderSettings,
    new NotificationPolicyService(prisma),
  );

  let schoolA: string;
  let schoolB: string;
  const cleanup = { schools: [] as string[] };

  const seedSchool = async (label: string, suffix: string) => {
    const school = await raw.schools.create({
      data: { name: `External ${label} ${suffix}`, nameAr: `مدرسة ${label}`, currency: 'SAR' },
    });
    await raw.schoolSettings.create({
      data: {
        schoolId: school.id,
        currency: 'SAR',
        timezone: 'Asia/Riyadh',
        notificationSmsEnabled: true,
        notificationEmailEnabled: true,
      },
    });
    const studentUser = await raw.users.create({
      data: {
        schoolId: school.id,
        fullName: `Student ${label}`,
        nameAr: `طالب ${label}`,
        email: `ext-stu-${label}-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    const parentUser = await raw.users.create({
      data: {
        schoolId: school.id,
        fullName: `Parent ${label}`,
        email: `ext-parent-${label}-${suffix}@test.local`,
        phone: '+201000000000',
        passwordHash: 'test-only-not-a-real-hash',
      },
    });
    const student = await raw.students.create({
      data: { schoolId: school.id, userId: studentUser.id },
    });
    await raw.parentStudents.create({
      data: { schoolId: school.id, parentId: parentUser.id, studentId: student.id, isPrimary: true },
    });
    await raw.attendance.create({
      data: {
        schoolId: school.id,
        studentId: student.id,
        sessionId: randomUUID(),
        eventType: 'CheckIn',
        status: 'Absent',
        attendanceDate: new Date('2026-12-30T00:00:00.000Z'),
      },
    });
    await raw.feeInvoices.create({
      data: {
        schoolId: school.id,
        studentId: student.id,
        invoiceNumber: `EXT-${label}-${suffix}`,
        title: 'رسوم',
        totalAmount: 1500,
        paidAmount: 0,
        balanceAmount: 1500,
        currency: 'SAR',
        issueDate: new Date('2026-12-01T00:00:00.000Z'),
        dueDate: new Date('2027-01-02T00:00:00.000Z'),
      },
    });
    cleanup.schools.push(school.id);
    return school.id;
  };

  beforeEach(() => {
    const notConfigured = (channel: string) => ({
      status: MessageStatus.NOT_CONFIGURED,
      error: `${channel} provider is not enabled`,
    });
    sender.sendSms.mockResolvedValue(notConfigured('SMS'));
    sender.sendEmail.mockResolvedValue(notConfigured('Email'));
    sender.sendWhatsApp.mockResolvedValue(notConfigured('WhatsApp'));
  });

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('External messaging test requires a local test database');
    }
    const suffix = Date.now().toString(36);
    schoolA = await seedSchool('A', suffix);
    schoolB = await seedSchool('B', suffix);
  });

  afterAll(async () => {
    for (const schoolId of cleanup.schools) {
      await raw.$executeRawUnsafe(`DELETE FROM outbox_events WHERE school_id = $1::uuid`, schoolId);
      await raw.feeInvoices.deleteMany({ where: { schoolId } });
      await raw.attendance.deleteMany({ where: { schoolId } });
      await raw.parentStudents.deleteMany({ where: { schoolId } });
      await raw.students.deleteMany({ where: { schoolId } });
      await raw.users.deleteMany({ where: { schoolId } });
      await raw.schoolSettings.deleteMany({ where: { schoolId } });
      await raw.schools.deleteMany({ where: { id: schoolId } });
    }
    await prisma.$disconnect();
    await raw.$disconnect();
  });

  it('absence alert enqueues exactly once across repeated runs', async () => {
    const first = await reminders.runAbsenceAlerts(schoolA, '2026-12-30');
    const second = await reminders.runAbsenceAlerts(schoolA, '2026-12-30');
    expect(first.enqueued).toBe(1);
    expect(second).toMatchObject({ enqueued: 0, duplicates: 1 });
  });

  it('fee reminder enqueues for the before-due stage', async () => {
    const summary = await reminders.runFeeReminders(schoolA, '2026-12-30');
    expect(summary.enqueued).toBe(1);
    const rows = await outbox.listForSchool(schoolA);
    expect(rows.map((r) => r.kind).sort()).toEqual(['absence-alert', 'fee-reminder']);
    expect(rows.every((r) => r.state === 'pending')).toBe(true);
  });

  it('disabled provider moves rows to not-configured, never sent', async () => {
    const summary = await outbox.processDue();
    expect(summary.notConfigured).toBe(2);
    expect(sender.sendWhatsApp).toHaveBeenCalledTimes(2);
    expect(summary.sent).toBe(0);
    const rows = await outbox.listForSchool(schoolA);
    expect(rows.every((r) => r.state === 'not-configured')).toBe(true);
    expect(rows[0].recipient).toBe('***0000');
  });

  it('school B sees none of school A messages and cannot retry them', async () => {
    await reminders.runAbsenceAlerts(schoolB, '2026-12-30');
    const rowsA = await outbox.listForSchool(schoolA);
    const rowsB = await outbox.listForSchool(schoolB);
    expect(rowsB).toHaveLength(1);
    expect(rowsB[0].id).not.toBe(rowsA[0].id);
    await expect(outbox.retryForSchool(schoolB, rowsA[0].id)).rejects.toThrow('not found');
    await expect(outbox.retryForSchool(schoolA, rowsA[0].id)).resolves.toMatchObject({
      state: 'pending',
    });
  });

  it('reminder settings persist per school with defaults elsewhere', async () => {
    const updated = await reminderSettings.update(schoolA, {
      absenceTime: '07:45',
      channels: ['sms', 'email'],
    });
    expect(updated.absenceTime).toBe('07:45');
    expect((await reminderSettings.get(schoolA)).channels).toEqual(['sms', 'email']);
    expect((await reminderSettings.get(schoolB)).absenceTime).toBe('08:30');
  });
});
