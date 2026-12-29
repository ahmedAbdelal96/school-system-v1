import { config } from 'dotenv';
import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import Queue from 'bull';
import { NotificationProcessor } from '../../src/modules/engagement/notifications/jobs/notification.processor';
const local = process.env.RUN_LOCAL_NOTIFICATION_INTEGRATION === 'true' ? describe : describe.skip;
local('scheduled notification dispatch using local Redis and PostgreSQL', () => {
  let db: PrismaClient;
  let queue: Queue.Queue;
  let userId: string;
  let notificationId: string;
  beforeAll(() => {
    config({ path: '.env', override: true });
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system')
      throw Error('Expected local development database');
    db = new PrismaClient();
    queue = new Queue(`notification-local-${randomUUID()}`, {
      redis: { host: '127.0.0.1', port: 6379 },
    });
  });
  afterAll(async () => {
    if (queue) {
      await queue.obliterate({ force: true });
      await queue.close();
    }
    if (db) {
      if (notificationId)
        await db.outboxEvents.deleteMany({
          where: {
            aggregateId: notificationId,
            eventType: { startsWith: 'notification.' },
          },
        });
      if (userId) await db.users.delete({ where: { id: userId } });
      await db.$disconnect();
    }
  });
  it('queues each channel once even when the poll repeats', async () => {
    const school = await db.schools.findFirstOrThrow({ where: { isDeleted: false } });
    const user = await db.users.create({
      data: { schoolId: school.id, fullName: 'Schedule queue test', passwordHash: 'test-only' },
    });
    userId = user.id;
    const notification = await db.userNotifications.create({
      data: {
        schoolId: school.id,
        userId,
        type: 'System',
        title: 'Scheduled',
        body: 'Test',
        isSent: false,
        scheduledFor: new Date(Date.now() - 1000),
        sendPushEnabled: false,
        sendEmailEnabled: true,
        sendSmsEnabled: true,
      },
    });
    notificationId = notification.id;
    const repo = {
      findScheduledNotifications: () =>
        db.userNotifications.findMany({ where: { id: notificationId, isSent: false } }),
    };
    const processor = new NotificationProcessor(
      queue as never,
      db as never,
      repo as never,
      {} as never,
      {} as never,
      {} as never,
      { setContext() {}, warn() {} } as never,
    );
    await processor.handleProcessScheduled({} as never);
    await processor.handleProcessScheduled({} as never);
    const events = await db.outboxEvents.findMany({
      where: { aggregateId: notificationId, eventType: { startsWith: 'notification.scheduled.' } },
    });
    expect(events).toHaveLength(2);
    for (const event of events) expect(await queue.getJob(`scheduled-${event.id}`)).not.toBeNull();
    expect(await queue.getWaitingCount()).toBe(2);
  });
  it('recovers a pending immediate delivery and does not enqueue it twice', async () => {
    const notification = await db.userNotifications.findUniqueOrThrow({ where: { id: notificationId } });
    const event = await db.outboxEvents.create({ data: {
      aggregateType: 'UserNotification', aggregateId: notification.id,
      eventType: 'notification.delivery.email', schoolId: notification.schoolId,
      payload: { schoolId: notification.schoolId, notificationId, userId, title: 'Test', body: 'Test' },
    } });
    const processor = new NotificationProcessor(queue as never, db as never,
      { findScheduledNotifications: async () => [] } as never,
      {} as never, {} as never, {} as never, { setContext() {}, warn() {} } as never);
    const before = await queue.getWaitingCount();
    await processor.handleProcessScheduled({} as never);
    expect(await queue.getJob(`delivery-${event.id}`)).not.toBeNull();
    const after = await queue.getWaitingCount();
    expect(after).toBeGreaterThan(before);
    await processor.handleProcessScheduled({} as never);
    expect(await queue.getWaitingCount()).toBe(after);
  });
});
