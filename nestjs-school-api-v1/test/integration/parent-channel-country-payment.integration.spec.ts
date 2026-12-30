import { PrismaClient } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { MessageStatus } from '../../src/shared/services/message-sender';
import { ExternalMessageOutboxService } from '../../src/modules/engagement/external-messaging/external-message-outbox.service';
import { ReminderSettingsService } from '../../src/modules/engagement/external-messaging/reminder-settings.service';
import { ScheduledRemindersService } from '../../src/modules/engagement/external-messaging/scheduled-reminders.service';
import { NotificationPolicyService } from '../../src/modules/engagement/notifications/services/notification-policy.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { DigitalTuitionCheckoutService } from '../../src/modules/operations/fees-finance/services/digital-tuition-checkout.service';
import { PaymentChannelsService } from '../../src/modules/operations/fees-finance/services/payment-channels.service';
import { CollectionOverviewService } from '../../src/modules/operations/fees-finance/services/collection-overview.service';
import { MoyasarService } from '../../src/modules/operations/wallet-funding/providers/moyasar.service';

/**
 * Parent channel + country payment proof on a local test database with
 * test-only provider doubles (nothing here claims a real send/payment):
 * - absence/result messages enqueue once with WhatsApp template params
 * - channel catalog follows the school country; unconfigured = unavailable
 * - Moyasar webhook: wrong secret / wrong amount settle nothing, valid
 *   settles once, replay is a duplicate
 * - collection overview counts by channel; schools stay isolated
 *
 *   RUN_PARENT_CHANNEL_TEST=true DATABASE_URL=postgresql://...test npx jest ...
 */
const run = process.env.RUN_PARENT_CHANNEL_TEST === 'true' ? describe : describe.skip;

run('Parent channel + country payment', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const sent: any[] = [];
  const sender = {
    sendSms: async (dto: any) => (sent.push(dto), { status: MessageStatus.SUCCESS, messageId: 'test-sms' }),
    sendEmail: async (dto: any) => (sent.push(dto), { status: MessageStatus.SUCCESS, messageId: 'test-email' }),
    sendWhatsApp: async (dto: any) => (sent.push(dto), { status: MessageStatus.SUCCESS, messageId: 'test-wa' }),
  };
  const outbox = new ExternalMessageOutboxService(prisma, tenantContext, sender as any);
  const reminderSettings = new ReminderSettingsService(prisma, tenantContext);
  const reminders = new ScheduledRemindersService(
    prisma, tenantContext, outbox, reminderSettings, new NotificationPolicyService(prisma),
  );

  const configValues: Record<string, string> = {
    MOYASAR_SECRET_KEY: 'sk_test_only',
    MOYASAR_WEBHOOK_SECRET: 'whsec_test_only',
  };
  const config = { get: (key: string) => configValues[key] ?? null } as any;
  const channels = new PaymentChannelsService(prisma, tenantContext, config);
  const moyasar = new MoyasarService(config);
  const logger: any = { setContext: jest.fn(), log: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const fees = new FeesFinanceService(raw as any, logger, null as any, null as any, null as any, null as any);
  const checkout = new DigitalTuitionCheckoutService(
    raw as any, fees, config, { createCheckoutIntent: async () => { throw new Error('not used'); } } as any,
    tenantContext, channels, moyasar,
  );
  const overview = new CollectionOverviewService(prisma, tenantContext);

  let saSchool: string;
  let egSchool: string;
  let saStudent: string;
  let saParent: string;
  let invoiceId: string;
  let intentId: string;
  const gradeId = randomUUID();

  const seed = async (label: string, country: string, currency: string, suffix: string) => {
    const school = await raw.schools.create({
      data: { name: `PC ${label} ${suffix}`, nameAr: `مدرسة ${label}`, currency, countryCode: country },
    });
    await raw.schoolSettings.create({
      data: { schoolId: school.id, currency, timezone: 'Asia/Riyadh', notificationSmsEnabled: true, notificationEmailEnabled: true },
    });
    const studentUser = await raw.users.create({
      data: { schoolId: school.id, fullName: `Student ${label}`, nameAr: `طالب ${label}`, email: `pc-stu-${label}-${suffix}@test.local`, passwordHash: 'test-only' },
    });
    const parentUser = await raw.users.create({
      data: { schoolId: school.id, fullName: `Parent ${label}`, nameAr: `ولي أمر ${label}`, email: `pc-parent-${label}-${suffix}@test.local`, phone: '+966500000000', passwordHash: 'test-only' },
    });
    const student = await raw.students.create({ data: { schoolId: school.id, userId: studentUser.id } });
    await raw.parentStudents.create({
      data: { schoolId: school.id, parentId: parentUser.id, studentId: student.id, isPrimary: true },
    });
    return { schoolId: school.id, studentId: student.id, parentId: parentUser.id };
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Parent channel test requires a local test database');
    }
    const suffix = Date.now().toString(36);
    const sa = await seed('SA', 'SA', 'SAR', suffix);
    const eg = await seed('EG', 'EG', 'EGP', suffix);
    saSchool = sa.schoolId; saStudent = sa.studentId; saParent = sa.parentId;
    egSchool = eg.schoolId;
    const invoice = await raw.feeInvoices.create({
      data: {
        schoolId: saSchool, studentId: saStudent, invoiceNumber: `PC-${suffix}`,
        title: 'رسوم', totalAmount: 1000, balanceAmount: 1000, currency: 'SAR',
        issueDate: new Date(), dueDate: new Date(Date.now() - 86400000),
      },
    });
    invoiceId = invoice.id;
    const intent = await raw.feePaymentIntents.create({
      data: {
        schoolId: saSchool, studentId: saStudent, invoiceId, invoiceIds: [invoiceId],
        amount: 1000, method: 'Online', channel: 'mada', status: 'PENDING',
        allocationPlan: [{ invoiceId, amount: 1000 }],
        requestedByUserId: saParent,
        createIdempotencyKey: `pc-create-${suffix}`,
        requestHash: 'test-hash',
        providerReference: `inv_test_${suffix}`,
        expiresAt: new Date(Date.now() + 3600000),
      },
    });
    intentId = intent.id;
  });

  afterAll(async () => {
    await raw.$disconnect();
  });

  it('result-published reaches the parent once, with template params, isolated per school', async () => {
    const input = {
      schoolId: saSchool, studentId: saStudent, studentName: 'طالب SA',
      subjectName: 'الرياضيات', gradeType: 'اختبار شهري', scoreText: '18/20', gradeId,
    };
    const first = await reminders.notifyResultPublished(input);
    const second = await reminders.notifyResultPublished(input);
    expect(first.enqueued).toBe(1);
    expect(second.enqueued).toBe(0);
    expect(second.duplicates).toBe(1);

    const processed = await outbox.processDue();
    expect(processed.sent).toBeGreaterThanOrEqual(1);
    const wa = sent.find((dto) => dto.templateName === 'school_result_published_ar');
    expect(wa?.templateParams).toEqual(['طالب SA', 'الرياضيات', 'اختبار شهري', 'مدرسة SA', '18/20']);

    const saLog = await outbox.listForSchool(saSchool, {});
    expect(saLog.some((m) => m.kind === 'result-published' && m.recipientName === 'ولي أمر SA')).toBe(true);
    const egLog = await outbox.listForSchool(egSchool, {});
    expect(egLog.some((m) => m.kind === 'result-published')).toBe(false);
  });

  it('channel catalog follows country and fails closed when unconfigured', async () => {
    const sa = await channels.statusForSchool(saSchool);
    expect(sa.channels.map((c) => c.id)).toEqual(['mada', 'applepay', 'card']);
    expect(sa.anyAvailable).toBe(true);

    const eg = await channels.statusForSchool(egSchool);
    expect(eg.channels.map((c) => c.id)).toEqual(['card', 'fawry', 'wallet']);
    expect(eg.anyAvailable).toBe(false);
    expect(eg.channels.find((c) => c.id === 'fawry')?.missingEnvKeys).toContain('PAYMOB_INTEGRATION_ID_FAWRY');
    await expect(channels.requireAvailable(egSchool, 'fawry')).rejects.toThrow('غير مفعّلة');

    await channels.updateEnabled(saSchool, ['mada']);
    const toggled = await channels.statusForSchool(saSchool);
    expect(toggled.channels.find((c) => c.id === 'applepay')?.available).toBe(false);
    await channels.updateEnabled(saSchool, ['mada', 'applepay', 'card']);
  });

  it('Moyasar webhook: wrong secret and wrong amount settle nothing; valid settles once', async () => {
    const payload = (secret: string) => ({
      id: `evt_${Date.now()}`,
      type: 'payment_paid',
      secret_token: secret,
      data: { id: 'pay_test_1', metadata: { intentId } },
    });
    await expect(checkout.processMoyasarWebhook(payload('wrong'))).rejects.toThrow('توقيع');

    const fetchSpy = jest.spyOn(moyasar, 'fetchPayment');
    fetchSpy.mockResolvedValue({
      id: 'pay_test_1', status: 'paid', amount: 99900, currency: 'SAR',
      metadata: { intentId },
    });
    await expect(checkout.processMoyasarWebhook(payload('whsec_test_only'))).rejects.toThrow('لا تطابق');
    let invoice = await raw.feeInvoices.findUnique({ where: { id: invoiceId } });
    expect(Number(invoice!.balanceAmount)).toBe(1000);

    fetchSpy.mockResolvedValue({
      id: 'pay_test_1', status: 'paid', amount: 100000, currency: 'SAR',
      metadata: { intentId },
    });
    const settled = await checkout.processMoyasarWebhook(payload('whsec_test_only'));
    expect(settled.status).toBe('CONFIRMED');
    invoice = await raw.feeInvoices.findUnique({ where: { id: invoiceId } });
    expect(Number(invoice!.balanceAmount)).toBe(0);
    const payments = await raw.feePayments.findMany({ where: { schoolId: saSchool, invoiceId } });
    expect(payments).toHaveLength(1);
    expect(payments[0].channel).toBe('mada');

    const replay = await checkout.processMoyasarWebhook(payload('whsec_test_only'));
    expect(replay.duplicate).toBe(true);
    expect(await raw.feePayments.count({ where: { schoolId: saSchool, invoiceId } })).toBe(1);
    fetchSpy.mockRestore();
  });

  it('collection overview counts today/month by channel and overdue honestly', async () => {
    const result = await overview.overview(saSchool);
    expect(result.today.total).toBe(1000);
    expect(result.today.byChannel.some((r) => r.channel === 'mada' && r.total === 1000)).toBe(true);
    expect(result.month.total).toBe(1000);
    expect(result.overdue.total).toBe(0);
    expect(result.paymentLinksThisMonth.paid).toBe(1);
    expect(result.paymentLinksThisMonth.opened).toBeNull();

    const egResult = await overview.overview(egSchool);
    expect(egResult.today.total).toBe(0);
  });
});
