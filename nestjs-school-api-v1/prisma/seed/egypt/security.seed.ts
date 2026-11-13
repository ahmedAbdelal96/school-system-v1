import { Prisma, PrismaClient, RateLimitType } from '@prisma/client';
import { randomUUID } from 'crypto';
import { Rng, SchoolRuntime, addDays, createManyChunked, nowMinusDays } from './shared';

export async function seedSecurityArtifacts(prisma: PrismaClient, rng: Rng, school: SchoolRuntime): Promise<void> {
  const allUserIds = [
    ...school.adminUsers,
    ...school.staffUsers,
    ...school.teacherUsers.map((t) => t.userId),
    ...school.parentUsers.map((p) => p.userId),
    ...school.studentUsers.map((s) => s.userId),
  ];

  const auditRows: Array<Prisma.AuditLogsCreateManyInput> = [];
  const failedLoginRows: Array<Prisma.FailedLoginsCreateManyInput> = [];
  const loginHistoryRows: Array<Prisma.LoginHistoryCreateManyInput> = [];

  for (let i = 0; i < 3200; i++) {
    const userId = rng.pick(allUserIds);
    auditRows.push({
      userId,
      action: rng.pick(['LOGIN_SUCCESS', 'LOGIN_FAILED', 'PAYMENT_POSTED', 'INVOICE_UPDATED', 'ATTENDANCE_MARKED']),
      category: rng.pick(['security', 'finance', 'attendance', 'operations']),
      resourceType: rng.pick(['user', 'invoice', 'attendance', 'payment']),
      resourceId: randomUUID(),
      ipAddress: `10.${rng.int(1, 12)}.${rng.int(0, 255)}.${rng.int(1, 254)}`,
      userAgent: rng.pick(['Mozilla/5.0 Chrome', 'Mozilla/5.0 Edge', 'Android App/1.0']),
      severity: rng.pick(['info', 'warning', 'critical']),
      details: { schoolId: school.schoolId, trace: randomUUID() },
      createdAt: addDays(nowMinusDays(60), rng.int(0, 60)),
    });
  }

  for (let i = 0; i < 900; i++) {
    failedLoginRows.push({
      email: `unknown.${rng.int(1, 3000)}@seeded-eg.local`,
      ipAddress: `172.16.${rng.int(1, 31)}.${rng.int(1, 254)}`,
      userAgent: rng.pick(['Mozilla/5.0', 'curl/8.0', 'UnknownBot/1.2']),
      failureReason: rng.pick(['Invalid credentials', 'Locked account', 'Token mismatch', 'Suspicious attempt']),
      attemptedAt: addDays(nowMinusDays(45), rng.int(0, 45)),
    });
  }

  for (let i = 0; i < 2600; i++) {
    const userId = rng.pick(allUserIds);
    const loginAt = addDays(nowMinusDays(55), rng.int(0, 55));
    const success = rng.chance(0.82);
    loginHistoryRows.push({
      id: randomUUID(),
      sessionId: randomUUID(),
      userId,
      email: `history.${i + 1}@seeded-eg.local`,
      ipAddress: `192.168.${rng.int(1, 50)}.${rng.int(1, 254)}`,
      status: success ? 'success' : 'failed',
      loginAt,
      logoutAt: success ? addDays(loginAt, 0) : null,
      failureReason: success ? null : rng.pick(['Wrong password', 'OTP failed', 'Account locked']),
      userAgent: rng.pick(['Mozilla/5.0', 'Mobile Safari', 'Android App']),
      deviceInfo: rng.pick(['Windows', 'Android', 'iOS']),
    });
  }

  await createManyChunked((data) => prisma.auditLogs.createMany({ data }), auditRows, 1000);
  await createManyChunked((data) => prisma.failedLogins.createMany({ data }), failedLoginRows, 1000);
  await createManyChunked((data) => prisma.loginHistory.createMany({ data }), loginHistoryRows, 1000);

  await prisma.rateLimits.createMany({
    data: [
      {
        id: randomUUID(),
        type: RateLimitType.IP,
        key: `ip:${school.plan.key}:127.0.0.1`,
        limit: 240,
        window: '1m',
        current: rng.int(0, 80),
        resetAt: addDays(new Date(), 0),
        description: 'Local testing throttle',
        schoolId: school.schoolId,
        isActive: true,
        isDeleted: false,
      },
      {
        id: randomUUID(),
        type: RateLimitType.SCHOOL,
        key: `school:${school.schoolId}:api`,
        limit: 3500,
        window: '1h',
        current: rng.int(800, 2800),
        resetAt: addDays(new Date(), 0),
        description: 'School API bucket',
        schoolId: school.schoolId,
        isActive: true,
        isDeleted: false,
      },
    ],
    skipDuplicates: true,
  });
}

