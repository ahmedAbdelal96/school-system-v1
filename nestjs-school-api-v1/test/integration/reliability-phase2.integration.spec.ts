import { ConflictException } from '@nestjs/common';
import { config as loadEnv } from 'dotenv';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { AppLoggerService } from '../../src/logger/logger.service';
import { IdempotencyService } from '../../src/modules/notifications/services/idempotency.service';
import { OutboxService } from '../../src/modules/notifications/services/outbox.service';

// Integration tests default to .env.test (smart_school_system_test), but reliability
// validation must target a prepared DB with applied migrations.
if (process.env.RELIABILITY_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.RELIABILITY_DATABASE_URL;
} else {
  loadEnv({ path: '.env', override: true });
}

const runReliabilityIntegration =
  process.env.RUN_RELIABILITY_INTEGRATION === 'true';
const describeReliability = runReliabilityIntegration ? describe : describe.skip;

describeReliability('Phase 2 Reliability Integration (Postgres)', () => {
  let prisma: PrismaService;
  let idempotencyService: IdempotencyService;
  let outboxService: OutboxService;

  const testScope = 'it:phase2:reliability';
  const testEventType = 'it.notification.delivery';

  const loggerMock: Pick<
    AppLoggerService,
    'setContext' | 'log' | 'warn' | 'error' | 'debug'
  > = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };

  beforeAll(async () => {
    prisma = new PrismaService();
    await prisma.$connect();

    idempotencyService = new IdempotencyService(
      prisma,
      loggerMock as AppLoggerService,
    );
    outboxService = new OutboxService(prisma, loggerMock as AppLoggerService);
  });

  beforeEach(async () => {
    await prisma.$executeRawUnsafe(
      `DELETE FROM idempotency_keys WHERE scope LIKE $1`,
      `${testScope}%`,
    );

    await prisma.$executeRawUnsafe(
      `DELETE FROM outbox_events WHERE event_type = $1`,
      testEventType,
    );
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('replays completed idempotent requests with same key and payload', async () => {
    const handler = jest.fn(async () => ({
      ok: true,
      timestamp: Date.now(),
    }));

    const first = await idempotencyService.execute({
      key: 'idempotency-key-1',
      scope: `${testScope}:send`,
      requestPayload: { userId: 'user-1', title: 'Hello' },
      handler,
    });

    const second = await idempotencyService.execute({
      key: 'idempotency-key-1',
      scope: `${testScope}:send`,
      requestPayload: { userId: 'user-1', title: 'Hello' },
      handler,
    });

    expect(first.replayed).toBe(false);
    expect(second.replayed).toBe(true);
    expect(second.result).toEqual(first.result);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('rejects same idempotency key when payload differs', async () => {
    await idempotencyService.execute({
      key: 'idempotency-key-2',
      scope: `${testScope}:send`,
      requestPayload: { userId: 'user-1', title: 'v1' },
      handler: async () => ({ ok: true }),
    });

    await expect(
      idempotencyService.execute({
        key: 'idempotency-key-2',
        scope: `${testScope}:send`,
        requestPayload: { userId: 'user-1', title: 'v2' },
        handler: async () => ({ ok: true }),
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('tracks outbox lifecycle from pending to completed', async () => {
    const event = await outboxService.createEvent({
      aggregateType: 'UserNotification',
      aggregateId: 'notification-1',
      eventType: testEventType,
      payload: { notificationId: 'notification-1', channel: 'email' },
      schoolId: null,
      maxRetries: 5,
    });

    await outboxService.markProcessing(event.id);
    await outboxService.markCompleted(event.id);

    const rows = await prisma.$queryRawUnsafe<
      Array<{ status: string; processed_at: Date | null }>
    >(
      `SELECT status, processed_at
       FROM outbox_events
       WHERE _id = $1::uuid`,
      event.id,
    );

    expect(rows[0]?.status).toBe('Completed');
    expect(rows[0]?.processed_at).not.toBeNull();
  });

  it('moves outbox events to dead-letter on final failed attempt', async () => {
    const event = await outboxService.createEvent({
      aggregateType: 'UserNotification',
      aggregateId: 'notification-2',
      eventType: testEventType,
      payload: { notificationId: 'notification-2', channel: 'sms' },
      schoolId: null,
      maxRetries: 2,
    });

    await outboxService.markFailedAttempt(event.id, {
      attemptsMade: 1,
      maxAttempts: 2,
      errorMessage: 'Temporary provider error',
      retryDelayMs: 1000,
    });

    let rows = await prisma.$queryRawUnsafe<
      Array<{ status: string; retry_count: number; next_retry_at: Date | null }>
    >(
      `SELECT status, retry_count, next_retry_at
       FROM outbox_events
       WHERE _id = $1::uuid`,
      event.id,
    );

    expect(rows[0]?.status).toBe('Failed');
    expect(rows[0]?.retry_count).toBe(1);
    expect(rows[0]?.next_retry_at).not.toBeNull();

    await outboxService.markFailedAttempt(event.id, {
      attemptsMade: 2,
      maxAttempts: 2,
      errorMessage: 'Final provider error',
      retryDelayMs: 1000,
    });

    rows = await prisma.$queryRawUnsafe<
      Array<{ status: string; retry_count: number; next_retry_at: Date | null }>
    >(
      `SELECT status, retry_count, next_retry_at
       FROM outbox_events
       WHERE _id = $1::uuid`,
      event.id,
    );

    expect(rows[0]?.status).toBe('DeadLetter');
    expect(rows[0]?.retry_count).toBe(2);
    expect(rows[0]?.next_retry_at).toBeNull();
  });
});
