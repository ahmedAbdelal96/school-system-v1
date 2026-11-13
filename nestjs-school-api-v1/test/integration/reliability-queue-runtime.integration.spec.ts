import { config as loadEnv } from 'dotenv';
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { BullModule, getQueueToken } from '@nestjs/bull';
import { Queue } from 'bull';
import { PrismaService } from '../../src/database/prisma/prisma.service';
import { AppLoggerService } from '../../src/logger/logger.service';
import { NotificationRepository } from '../../src/modules/notifications/repositories/notification.repository';
import { NotificationValidationService } from '../../src/modules/notifications/services/notification-validation.service';
import { OutboxService } from '../../src/modules/notifications/services/outbox.service';
import { NotificationProcessor } from '../../src/modules/notifications/jobs/notification.processor';
import {
  NOTIFICATION_QUEUE,
  NotificationJobName,
  DeliverEmailJob,
} from '../../src/modules/notifications/jobs/notification.jobs';
import {
  MessageSenderService,
  MessageChannel,
  MessageStatus,
} from '../../src/shared/services/message-sender';

if (process.env.RELIABILITY_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.RELIABILITY_DATABASE_URL;
} else {
  loadEnv({ path: '.env', override: true });
}

const runQueueReliabilityIntegration =
  process.env.RUN_RELIABILITY_QUEUE_INTEGRATION === 'true';
const describeQueueReliability = runQueueReliabilityIntegration
  ? describe
  : describe.skip;

describeQueueReliability('Phase 2 Reliability Runtime Queue Integration (Redis/Bull)', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let outboxService: OutboxService;
  let queue: Queue;
  let messageSenderMock: {
    sendEmail: jest.Mock;
    sendSms: jest.Mock;
    send: jest.Mock;
  };

  const successEventType = 'it.queue.delivery.success';
  const failureEventType = 'it.queue.delivery.failure';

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

  const waitForOutboxStatus = async (
    id: string,
    expectedStatus: 'Completed' | 'DeadLetter',
    timeoutMs = 15000,
  ): Promise<void> => {
    const started = Date.now();

    while (Date.now() - started < timeoutMs) {
      const rows = await prisma.$queryRawUnsafe<Array<{ status: string }>>(
        `SELECT status FROM outbox_events WHERE _id = $1::uuid`,
        id,
      );

      if (rows[0]?.status === expectedStatus) {
        return;
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    throw new Error(
      `Timed out waiting for outbox event ${id} to reach status ${expectedStatus}`,
    );
  };

  beforeAll(async () => {
    messageSenderMock = {
      sendEmail: jest.fn(),
      sendSms: jest.fn(),
      send: jest.fn(),
    };

    const redisHost = process.env.REDIS_HOST || '127.0.0.1';
    const redisPort = Number(process.env.REDIS_PORT || 6379);
    const redisPassword = process.env.REDIS_PASSWORD || undefined;
    const redisDb = Number(process.env.REDIS_DB || 0);

    const moduleRef: TestingModule = await Test.createTestingModule({
      imports: [
        BullModule.forRoot({
          redis: {
            host: redisHost,
            port: redisPort,
            password: redisPassword,
            db: redisDb,
            connectTimeout: 5000,
          },
        }),
        BullModule.registerQueue({
          name: NOTIFICATION_QUEUE,
          defaultJobOptions: {
            removeOnComplete: 20,
            removeOnFail: 50,
          },
        }),
      ],
      providers: [
        PrismaService,
        OutboxService,
        NotificationProcessor,
        {
          provide: MessageSenderService,
          useValue: messageSenderMock,
        },
        {
          provide: NotificationRepository,
          useValue: {},
        },
        {
          provide: NotificationValidationService,
          useValue: {},
        },
        {
          provide: AppLoggerService,
          useValue: loggerMock,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();

    prisma = app.get(PrismaService);
    outboxService = app.get(OutboxService);
    queue = app.get<Queue>(getQueueToken(NOTIFICATION_QUEUE));
  });

  beforeEach(async () => {
    jest.clearAllMocks();

    await queue.empty();
    await queue.clean(0, 'completed');
    await queue.clean(0, 'failed');
    await queue.clean(0, 'wait');
    await queue.clean(0, 'delayed');
    await queue.clean(0, 'active');

    await prisma.$executeRawUnsafe(
      `DELETE FROM outbox_events WHERE event_type IN ($1, $2)`,
      successEventType,
      failureEventType,
    );
  });

  afterAll(async () => {
    await queue.close();
    await app.close();
  });

  it('marks outbox as Completed when email delivery succeeds', async () => {
    messageSenderMock.sendEmail.mockResolvedValue({
      status: MessageStatus.SUCCESS,
      channel: MessageChannel.EMAIL,
      timestamp: new Date(),
    });

    const outbox = await outboxService.createEvent({
      aggregateType: 'UserNotification',
      aggregateId: 'queue-success-notification',
      eventType: successEventType,
      payload: { channel: 'email' },
      maxRetries: 3,
    });

    const jobPayload: DeliverEmailJob = {
      outboxEventId: outbox.id,
      notificationId: 'queue-success-notification',
      userId: 'queue-user-1',
      userEmail: 'queue.success@example.com',
      title: 'Queue Success',
      body: 'Runtime queue flow success test',
    };

    const job = await queue.add(NotificationJobName.DELIVER_EMAIL, jobPayload, {
      attempts: 3,
      backoff: { type: 'exponential', delay: 250 },
      removeOnComplete: true,
      removeOnFail: true,
    });

    await job.finished();
    await waitForOutboxStatus(outbox.id, 'Completed');

    const rows = await prisma.$queryRawUnsafe<
      Array<{ status: string; processed_at: Date | null; retry_count: number }>
    >(
      `SELECT status, processed_at, retry_count
       FROM outbox_events
       WHERE _id = $1::uuid`,
      outbox.id,
    );

    expect(rows[0]?.status).toBe('Completed');
    expect(rows[0]?.processed_at).not.toBeNull();
    expect(rows[0]?.retry_count).toBe(0);
    expect(messageSenderMock.sendEmail).toHaveBeenCalled();
  });

  it('marks outbox as DeadLetter after final retry failure and emits dead-letter job', async () => {
    messageSenderMock.sendEmail.mockResolvedValue({
      status: MessageStatus.FAILED,
      channel: MessageChannel.EMAIL,
      error: 'Provider unavailable',
      timestamp: new Date(),
    });

    const outbox = await outboxService.createEvent({
      aggregateType: 'UserNotification',
      aggregateId: 'queue-fail-notification',
      eventType: failureEventType,
      payload: { channel: 'email' },
      maxRetries: 2,
    });

    const jobPayload: DeliverEmailJob = {
      outboxEventId: outbox.id,
      notificationId: 'queue-fail-notification',
      userId: 'queue-user-2',
      userEmail: 'queue.fail@example.com',
      title: 'Queue Failure',
      body: 'Runtime queue flow failure test',
    };

    const job = await queue.add(NotificationJobName.DELIVER_EMAIL, jobPayload, {
      attempts: 2,
      backoff: { type: 'exponential', delay: 200 },
      removeOnComplete: false,
      removeOnFail: false,
    });

    await expect(job.finished()).rejects.toBeDefined();
    await waitForOutboxStatus(outbox.id, 'DeadLetter');

    const rows = await prisma.$queryRawUnsafe<
      Array<{ status: string; retry_count: number; last_error: string | null }>
    >(
      `SELECT status, retry_count, last_error
       FROM outbox_events
       WHERE _id = $1::uuid`,
      outbox.id,
    );

    expect(rows[0]?.status).toBe('DeadLetter');
    expect(rows[0]?.retry_count).toBeGreaterThanOrEqual(2);
    expect(rows[0]?.last_error).toContain('Provider unavailable');
    expect(messageSenderMock.sendEmail.mock.calls.length).toBeGreaterThanOrEqual(1);
  });
});
