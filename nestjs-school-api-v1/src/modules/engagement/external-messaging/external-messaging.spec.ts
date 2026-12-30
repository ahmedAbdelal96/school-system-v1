import { MessageStatus } from '../../../shared/services/message-sender';
import { ExternalMessageOutboxService } from './external-message-outbox.service';
import { ScheduledRemindersService, localParts } from './scheduled-reminders.service';

const tenant = { runAsSystem: (cb: any) => cb() } as any;

describe('ExternalMessageOutboxService', () => {
  const makePrisma = () => ({
    outboxEvents: {
      findFirst: jest.fn(),
      create: jest.fn(),
      findMany: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({}),
    },
    $executeRawUnsafe: jest.fn().mockResolvedValue(1),
    $queryRawUnsafe: jest.fn(),
  });

  it('enqueue is idempotent per school + dedupeKey', async () => {
    const prisma = makePrisma();
    prisma.outboxEvents.findFirst.mockResolvedValue({ id: 'existing', status: 'Pending' });
    const service = new ExternalMessageOutboxService(prisma as any, tenant, {} as any);
    const result = await service.enqueue({
      schoolId: 'school-a',
      channel: 'sms',
      recipient: '+2010',
      body: 'x',
      kind: 'absence-alert',
      dedupeKey: 'absence:1:parent:sms',
    });
    expect(result).toEqual({ id: 'existing', created: false, state: 'pending' });
    expect(prisma.outboxEvents.create).not.toHaveBeenCalled();
    expect(prisma.outboxEvents.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ schoolId: 'school-a' }),
      }),
    );
  });

  it('not-configured provider lands in explicit NotConfigured state, never sent', async () => {
    const prisma = makePrisma();
    prisma.outboxEvents.findMany.mockResolvedValue([
      {
        id: 'row-1',
        schoolId: 'school-a',
        retryCount: 0,
        maxRetries: 5,
        payload: { channel: 'sms', recipient: '+2010', body: 'تنبيه' },
      },
    ]);
    const sender = {
      sendSms: jest.fn().mockResolvedValue({
        status: MessageStatus.NOT_CONFIGURED,
        error: 'SMS provider is not enabled (SMS_ENABLED)',
      }),
    };
    const service = new ExternalMessageOutboxService(prisma as any, tenant, sender as any);
    await expect(service.processDue()).resolves.toEqual({
      processed: 1,
      sent: 0,
      failed: 0,
      notConfigured: 1,
    });
    const sql = prisma.$executeRawUnsafe.mock.calls[0][0] as string;
    expect(sql).toContain("'NotConfigured'");
    expect(sql).not.toContain("'Completed'");
  });

  it('provider failure retries with bound, then dead-letters', async () => {
    const prisma = makePrisma();
    prisma.outboxEvents.findMany.mockResolvedValue([
      {
        id: 'row-1',
        schoolId: 'school-a',
        retryCount: 4,
        maxRetries: 5,
        payload: { channel: 'email', recipient: 'p@example.com', subject: 's', body: 'b' },
      },
    ]);
    const sender = {
      sendEmail: jest.fn().mockResolvedValue({ status: MessageStatus.FAILED, error: 'HTTP 500' }),
    };
    const service = new ExternalMessageOutboxService(prisma as any, tenant, sender as any);
    await service.processDue();
    expect(prisma.outboxEvents.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'DeadLetter', retryCount: 5, nextRetryAt: null }),
      }),
    );
  });

  it('review list is school-scoped and masks recipients', async () => {
    const prisma = makePrisma();
    prisma.$queryRawUnsafe.mockResolvedValue([
      {
        id: 'row-1',
        eventType: 'external.message.sms',
        status: 'NotConfigured',
        payload: { kind: 'absence-alert', channel: 'sms', recipient: '+201012345678', body: 'b' },
        retryCount: 0,
        maxRetries: 5,
        lastError: 'not enabled',
        createdAt: new Date(),
        processedAt: null,
      },
    ]);
    const service = new ExternalMessageOutboxService(prisma as any, tenant, {} as any);
    const rows = await service.listForSchool('school-a');
    expect(prisma.$queryRawUnsafe.mock.calls[0][1]).toBe('school-a');
    expect(rows[0]).toMatchObject({ state: 'not-configured', recipient: '***5678' });
  });

  it('retry only touches rows of the same school', async () => {
    const prisma = makePrisma();
    prisma.$executeRawUnsafe.mockResolvedValue(0);
    const service = new ExternalMessageOutboxService(prisma as any, tenant, {} as any);
    await expect(service.retryForSchool('school-b', 'row-of-a')).rejects.toThrow('not found');
    expect(prisma.$executeRawUnsafe.mock.calls[0][0]).toContain('school_id = $2::uuid');
  });
});

describe('ScheduledRemindersService', () => {
  const settings = {
    absenceEnabled: true,
    feeEnabled: true,
    absenceTime: '08:30',
    feeTime: '09:00',
    feeDaysBefore: 3,
    feeDaysAfter: 1,
    channels: ['whatsapp', 'sms', 'email'] as const,
  };

  const makeService = (overrides: any = {}) => {
    const prisma = {
      attendance: { findMany: jest.fn().mockResolvedValue([{ id: 'att-1', studentId: 'stu-1' }]) },
      feeInvoices: { findMany: jest.fn().mockResolvedValue([]) },
      schools: { findUnique: jest.fn().mockResolvedValue({ nameAr: 'مدرسة النور', name: 'Alnoor' }) },
      parentStudents: {
        findMany: jest.fn().mockResolvedValue([{ studentId: 'stu-1', parentId: 'parent-1' }]),
      },
      users: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'parent-1', phone: '+2010', email: 'p@example.com' }]),
      },
      students: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ id: 'stu-1', users: { fullName: 'Ahmed', nameAr: 'أحمد' } }]),
      },
      schoolSettings: { findMany: jest.fn().mockResolvedValue([]) },
      ...overrides,
    };
    const outbox = {
      enqueue: jest.fn().mockResolvedValue({ id: 'm1', created: true, state: 'pending' }),
      processDue: jest.fn().mockResolvedValue({}),
    };
    const reminderSettings = { get: jest.fn().mockResolvedValue(settings) };
    const policy = {
      get: jest.fn().mockResolvedValue({
        notificationSmsEnabled: true,
        notificationEmailEnabled: true,
        notificationInAppEnabled: true,
        notificationPushEnabled: false,
      }),
    };
    const service = new ScheduledRemindersService(
      prisma as any,
      tenant,
      outbox as any,
      reminderSettings as any,
      policy as any,
    );
    return { service, prisma, outbox, policy };
  };

  it('absence alert enqueues once per parent with a stable dedupe key', async () => {
    const { service, outbox } = makeService();
    const first = await service.runAbsenceAlerts('school-a', '2026-12-30', settings as any);
    expect(first.enqueued).toBe(1);
    expect(outbox.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-a',
        channel: 'whatsapp',
        dedupeKey: 'absence:att-1:parent-1:whatsapp',
        body: expect.stringContaining('أحمد'),
      }),
    );
    outbox.enqueue.mockResolvedValue({ id: 'm1', created: false, state: 'pending' });
    const second = await service.runAbsenceAlerts('school-a', '2026-12-30', settings as any);
    expect(second).toMatchObject({ enqueued: 0, duplicates: 1 });
  });

  it('school policy disabling sms/email falls through channels honestly', async () => {
    const { service, outbox, policy } = makeService();
    policy.get.mockResolvedValue({
      notificationSmsEnabled: false,
      notificationEmailEnabled: false,
      notificationInAppEnabled: true,
      notificationPushEnabled: false,
    });
    const noWhatsapp = { ...settings, channels: ['sms', 'email'] as const };
    const summary = await service.runAbsenceAlerts('school-a', '2026-12-30', noWhatsapp as any);
    expect(summary).toMatchObject({ enqueued: 0, skippedNoChannel: 1 });
    expect(outbox.enqueue).not.toHaveBeenCalled();
  });

  it('fee reminder targets before/after due dates with balance and dedupe stage', async () => {
    const { service, prisma, outbox } = makeService();
    prisma.feeInvoices.findMany.mockResolvedValue([
      {
        id: 'inv-1',
        studentId: 'stu-1',
        invoiceNumber: 'INV-1',
        balanceAmount: '1500.00',
        currency: 'SAR',
        dueDate: new Date('2027-01-02T00:00:00.000Z'),
      },
    ]);
    const summary = await service.runFeeReminders('school-a', '2026-12-30', settings as any);
    expect(summary.enqueued).toBe(1);
    const where = prisma.feeInvoices.findMany.mock.calls[0][0].where;
    expect(where.schoolId).toBe('school-a');
    expect(where.dueDate.in.map((d: Date) => d.toISOString().slice(0, 10))).toEqual([
      '2027-01-02',
      '2026-12-29',
    ]);
    expect(outbox.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        kind: 'fee-reminder',
        dedupeKey: 'fee:inv-1:before:2027-01-02:parent-1:whatsapp',
        body: expect.stringContaining('1500.00'),
      }),
    );
  });

  it('parents are resolved only inside the same school', async () => {
    const { service, prisma } = makeService();
    await service.runAbsenceAlerts('school-a', '2026-12-30', settings as any);
    expect(prisma.parentStudents.findMany.mock.calls[0][0].where.schoolId).toBe('school-a');
    expect(prisma.users.findMany.mock.calls[0][0].where.schoolId).toBe('school-a');
    expect(prisma.attendance.findMany.mock.calls[0][0].where.schoolId).toBe('school-a');
  });

  it('localParts respects school timezone', () => {
    // 05:30 UTC = 08:30 Asia/Riyadh
    const parts = localParts(new Date('2026-12-30T05:30:00.000Z'), 'Asia/Riyadh');
    expect(parts).toMatchObject({ date: '2026-12-30', time: '08:30' });
  });
});
