import { PrismaClient } from '@prisma/client';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { TenantContextService } from '../../src/common/tenant/tenant-context.service';
import { SubscriptionService } from '../../src/modules/platform/platform-ops/subscription.service';
import { SystemHealthService } from '../../src/modules/platform/platform-ops/system-health.service';
import { AuditLogsService } from '../../src/modules/platform/audit-logs/audit-logs.service';
import { FeesFinanceService } from '../../src/modules/operations/fees-finance/fees-finance.service';
import { LedgerService } from '../../src/modules/operations/ledger/ledger.service';

/**
 * Platform selling & operations proof on a real local PostgreSQL:
 * plans/subscriptions/limits/expiry, two-school + platform isolation,
 * school-level audit, fee journal auto-posting (no silent skip), deep
 * health/capabilities honesty, and a real backup -> restore cycle with
 * matching row counts.
 *
 * Run:
 *   RUN_PLATFORM_OPS_TEST=true \
 *   DATABASE_URL=postgresql://postgres@127.0.0.1:55441/school_platform_test \
 *   npx jest --config=jest.config.ts \
 *     --testPathPatterns='test/integration/platform-ops-local.integration.spec.ts$' --runInBand
 */
const run = process.env.RUN_PLATFORM_OPS_TEST === 'true' ? describe : describe.skip;

run('Platform ops: subscriptions, limits, expiry, audit, backup', () => {
  const raw = new PrismaClient();
  const tenantContext = new TenantContextService();
  const prisma = new PrismaService(tenantContext);
  const subscriptions = new SubscriptionService(prisma, tenantContext);
  const logger: any = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };
  const audit = new AuditLogsService(prisma, logger, tenantContext);
  const suffix = Date.now().toString(36);
  const ids: Record<string, string> = {};

  const makeSchool = async (label: string) => {
    const school = await raw.schools.create({
      data: { name: `Platform ${label} ${suffix}`, nameAr: `مدرسة ${label}`, currency: 'EGP' },
    });
    await raw.schoolSettings.create({ data: { schoolId: school.id, currency: 'EGP' } });
    const admin = await raw.users.create({
      data: {
        schoolId: school.id,
        fullName: `Admin ${label}`,
        email: `platform-${label.toLowerCase()}-${suffix}@test.local`,
        passwordHash: 'test-only-not-a-real-hash',
        backupCodes: [],
      },
    });
    return { school, admin };
  };

  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL || '');
    if (!['localhost', '127.0.0.1'].includes(url.hostname) || !url.pathname.includes('test')) {
      throw new Error('Platform ops test requires a local test database');
    }
    const a = await makeSchool('A');
    const b = await makeSchool('B');
    ids.schoolA = a.school.id;
    ids.adminA = a.admin.id;
    ids.schoolB = b.school.id;
    ids.adminB = b.admin.id;
  });

  afterAll(async () => {
    await raw.$disconnect();
    await prisma.$disconnect();
  });

  it('seeds suggested plans without prices and assigns a trial in one call', async () => {
    const seeded = await subscriptions.seedSuggestedPlans(ids.adminA);
    expect(seeded.plans.length).toBeGreaterThanOrEqual(3);
    for (const plan of seeded.plans) {
      expect(plan.priceMonthly).toBeNull();
    }
    const trial = seeded.plans.find((p) => p.code === 'trial')!;
    ids.planTrial = trial.id;

    const sub = await subscriptions.assign(
      ids.schoolA,
      { planId: trial.id, mode: 'trial', trialDays: 30, graceDays: 14 },
      ids.adminA,
    );
    expect(sub.effectiveState).toBe('trial');
    expect(sub.writesAllowed).toBe(true);

    const events = await raw.subscriptionEvents.findMany({ where: { schoolId: ids.schoolA } });
    expect(events.map((e) => e.action)).toContain('TRIAL_STARTED');
  });

  it('enforces plan limits at addition with a clear Arabic refusal', async () => {
    const tiny = await subscriptions.createPlan(
      {
        code: `tiny-${suffix}`,
        nameAr: 'مصغرة للاختبار',
        maxStudents: 1,
        maxUsers: 1,
        maxMessagesMonthly: 1,
      },
      ids.adminA,
    );
    await subscriptions.assign(
      ids.schoolB,
      { planId: tiny.id, mode: 'active', periodMonths: 1 },
      ids.adminA,
    );

    // School B already has 1 user (its admin): the next user is refused.
    await expect(subscriptions.assertCanAdd(ids.schoolB, 'users', 1)).rejects.toThrow(/حد باقة/);
    // One student fits, two at once do not.
    await expect(subscriptions.assertCanAdd(ids.schoolB, 'students', 1)).resolves.toBeUndefined();
    await expect(subscriptions.assertCanAdd(ids.schoolB, 'students', 2)).rejects.toThrow(/الطلاب/);
    // School A (trial plan, higher limits) is unaffected.
    await expect(subscriptions.assertCanAdd(ids.schoolA, 'users', 1)).resolves.toBeUndefined();
  });

  it('expiry: grace keeps writes, past grace pauses writes but status stays readable', async () => {
    const past = new Date(Date.now() - 20 * 24 * 3600 * 1000);
    await raw.schoolSubscriptions.update({
      where: { schoolId: ids.schoolA },
      data: { status: 'Active', trialEndsAt: null, currentPeriodEnd: past, graceDays: 14 },
    });
    let status = await tenantContext.run(ids.schoolA, () =>
      subscriptions.schoolStatus(ids.schoolA),
    );
    expect(status.effectiveState).toBe('expired');
    expect(status.writesAllowed).toBe(false);
    expect(status.warningAr).toContain('بياناتكم محفوظة');

    const grace = new Date(Date.now() - 3 * 24 * 3600 * 1000);
    await raw.schoolSubscriptions.update({
      where: { schoolId: ids.schoolA },
      data: { currentPeriodEnd: grace },
    });
    status = await tenantContext.run(ids.schoolA, () => subscriptions.schoolStatus(ids.schoolA));
    expect(status.effectiveState).toBe('grace');
    expect(status.writesAllowed).toBe(true);
    expect(status.warningAr).toContain('فترة سماح');

    // One-click activation restores full access.
    const activated = await subscriptions.activate(ids.schoolA, 12, ids.adminA);
    expect(activated.effectiveState).toBe('active');
    expect(activated.writesAllowed).toBe(true);
  });

  it('platform overview sees both schools; a school sees only its own subscription', async () => {
    const overview = await subscriptions.overview();
    const mine = overview.schools.filter((s) => [ids.schoolA, ids.schoolB].includes(s.schoolId));
    expect(mine).toHaveLength(2);
    expect(overview.cards.schools).toBeGreaterThanOrEqual(2);

    // Tenant enforcement: school A context cannot read school B subscription.
    const leaked = await tenantContext.run(ids.schoolA, () =>
      prisma.schoolSubscriptions.findMany({ where: { schoolId: ids.schoolB } }),
    );
    expect(leaked).toHaveLength(0);
  });

  it('school-level audit: stamped at write, auditor of A never sees B', async () => {
    await tenantContext.run(ids.schoolA, () =>
      audit.createAuditLog({
        userId: ids.adminA,
        action: 'FEE_PAYMENT_RECORDED' as any,
        entity: 'FINANCE' as any,
        entityId: 'payment-a',
      }),
    );
    await tenantContext.run(ids.schoolB, () =>
      audit.createAuditLog({
        userId: ids.adminB,
        action: 'FEE_PAYMENT_RECORDED' as any,
        entity: 'FINANCE' as any,
        entityId: 'payment-b',
      }),
    );
    // Direct tx-style create inside school A context is stamped centrally.
    await tenantContext.run(ids.schoolA, () =>
      prisma.auditLogs.create({
        data: { userId: ids.adminA, action: 'USER_CHANGED', category: 'SECURITY' },
      }),
    );

    const forA = await audit.findAuditLogs({ page: 1, limit: 50 } as any, ids.schoolA);
    const entityIds = forA.data.map((row: any) => row.entityId);
    expect(entityIds).toContain('payment-a');
    expect(entityIds).not.toContain('payment-b');
    expect(forA.data.every((row: any) => !row.schoolId || row.schoolId === ids.schoolA)).toBe(true);
    expect(
      forA.data.some((row: any) => row.action === 'USER_CHANGED' && row.schoolId === ids.schoolA),
    ).toBe(true);
  });

  it('fee journal posts with auto-created accounts — no silent skip in BillingOnly', async () => {
    const fees = new FeesFinanceService(prisma as any, logger, new LedgerService(prisma));
    const invoice = await raw.feeInvoices.create({
      data: {
        schoolId: ids.schoolA,
        studentId: (
          await raw.students.create({
            data: { schoolId: ids.schoolA, userId: ids.adminA },
          })
        ).id,
        invoiceNumber: `INV-PLAT-${suffix}`,
        title: 'رسوم اختبار',
        totalAmount: '1000',
        balanceAmount: '1000',
        issueDate: new Date(),
        dueDate: new Date(),
      },
    });
    await tenantContext.run(ids.schoolA, () =>
      prisma.$transaction(async (tx) => {
        await (fees as any).tryCreateInvoiceLedgerJournal(tx, {
          invoice: {
            id: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            studentId: invoice.studentId,
            termId: null,
            totalAmount: 1000,
            issueDate: new Date(),
          },
          structure: { classId: null },
          user: { id: ids.adminA },
          schoolId: ids.schoolA,
        });
      }),
    );
    const journal = await raw.ledgerJournal.findFirst({
      where: { schoolId: ids.schoolA, sourceType: 'FeeInvoice', sourceId: invoice.id },
    });
    expect(journal).not.toBeNull();
    const accounts = await raw.ledgerAccount.findMany({
      where: { schoolId: ids.schoolA, code: { in: ['1400', '3100'] } },
    });
    expect(accounts).toHaveLength(2);
  });

  it('deep health and capabilities are honest about unactivated providers', async () => {
    const config: any = {
      get: (key: string, fallback?: any) =>
        key === 'redis.host' ? '127.0.0.1' : key === 'redis.port' ? 6399 : fallback,
    };
    const provider = (configured: boolean) => ({
      describe: () => ({
        provider: null,
        enabled: false,
        configured,
        missingEnvKeys: configured ? [] : ['SOME_KEY'],
      }),
    });
    const health = new SystemHealthService(
      prisma,
      tenantContext,
      config,
      provider(false) as any,
      provider(false) as any,
      provider(false) as any,
    );
    const deep = await health.deep();
    expect(deep.checks.find((c) => c.key === 'database')?.state).toBe('ok');
    expect(deep.checks.find((c) => c.key === 'redis_queue')?.state).toBe('not_configured');
    expect(deep.checks.find((c) => c.key === 'outbox')).toBeDefined();
    expect(deep.checks.find((c) => c.key === 'migrations')?.state).toBe('ok');

    const caps = await health.capabilities();
    const byKey = Object.fromEntries(caps.capabilities.map((c) => [c.key, c]));
    expect(byKey.whatsapp.state).toBe('needs_activation');
    expect(byKey.online_payment.state).toBe('needs_activation');
    expect(byKey.server_pdf.state).toBe('needs_activation');
    expect(byKey.zatca.state).toBe('partial');
    expect(byKey.eta.state).toBe('partial');
    expect(byKey.zatca.detailAr).toContain('المرحلة الثانية');
  });

  it('backup -> restore into a new database with matching counts', async () => {
    const backupDir = mkdtempSync(join(tmpdir(), 'school-backup-test-'));
    const scripts = join(__dirname, '..', '..', 'scripts', 'backup');
    execFileSync('bash', [join(scripts, 'backup.sh')], {
      env: { ...process.env, BACKUP_DIR: backupDir, BACKUP_KEEP: '3' },
      stdio: 'pipe',
    });
    const dumps = readdirSync(backupDir).filter((f) => f.endsWith('.dump'));
    expect(dumps).toHaveLength(1);
    expect(readdirSync(backupDir).some((f) => f.endsWith('.sha256'))).toBe(true);

    const url = new URL(process.env.DATABASE_URL!);
    const restoredName = `${url.pathname.slice(1)}_restored_${suffix}`;
    const restoredUrl = `${url.protocol}//${url.username}@${url.host}/${restoredName}`;
    execFileSync('bash', [join(scripts, 'restore.sh'), join(backupDir, dumps[0]), restoredUrl], {
      stdio: 'pipe',
    });

    const restored = new PrismaClient({ datasources: { db: { url: restoredUrl } } });
    try {
      const [schoolsBefore, schoolsAfter, subsBefore, subsAfter, auditBefore, auditAfter] =
        await Promise.all([
          raw.schools.count(),
          restored.schools.count(),
          raw.schoolSubscriptions.count(),
          restored.schoolSubscriptions.count(),
          raw.auditLogs.count(),
          restored.auditLogs.count(),
        ]);
      expect(schoolsAfter).toBe(schoolsBefore);
      expect(subsAfter).toBe(subsBefore);
      expect(auditAfter).toBe(auditBefore);
      expect(schoolsAfter).toBeGreaterThanOrEqual(2);
    } finally {
      await restored.$disconnect();
      execFileSync('dropdb', [
        '-h',
        url.hostname,
        '-p',
        url.port,
        '-U',
        url.username,
        restoredName,
      ]);
    }
  }, 120_000);
});
