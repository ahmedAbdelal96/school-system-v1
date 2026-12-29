import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { NotificationProcessor } from '../../src/modules/engagement/notifications/jobs/notification.processor';
const local = process.env.RUN_LOCAL_NOTIFICATION_INTEGRATION === 'true' ? describe : describe.skip;
local('scheduled notification dispatch with local database', () => {
  let db: PrismaClient;
  let userId: string;
  let notificationId: string;
  beforeAll(() => {
    config({ path: '.env', override: true });
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system')
      throw Error('Expected local development database');
    db = new PrismaClient();
  });
  afterAll(async () => {
    if (db) {
      if (notificationId)
        await db.outboxEvents.deleteMany({
          where: {
            aggregateId: notificationId,
            eventType: { startsWith: 'notification.scheduled.' },
          },
        });
      if (userId) await db.users.delete({ where: { id: userId } });
      await db.$disconnect();
    }
  });
  it('commits one event per enabled channel, recovers queue failure and avoids duplicate release under concurrency', async () => {
    const school = await db.schools.findFirstOrThrow({ where: { isDeleted: false } });
    const user = await db.users.create({
      data: { schoolId: school.id, fullName: 'Schedule integration', passwordHash: 'test-only' },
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
        sendPushEnabled: true,
        sendEmailEnabled: true,
        sendSmsEnabled: false,
      },
    });
    notificationId = notification.id;
    const repository = {
      findScheduledNotifications: () =>
        db.userNotifications.findMany({ where: { id: notificationId, isSent: false } }),
    };
    const jobs = new Map<string, string>();
    let fail = true;
    const queue = {
      add: jest.fn(async (name, _payload, options) => {
        if (fail) throw new Error('queue unavailable');
        jobs.set(options.jobId, name);
      }),
    };
    const logger = { setContext() {}, warn() {} };
    const processor = new NotificationProcessor(
      queue as never,
      db as never,
      repository as never,
      {} as never,
      {} as never,
      {} as never,
      logger as never,
      { invalidateUnreadCountCache: jest.fn() } as never,
    );
    await Promise.all([
      processor.handleProcessScheduled({} as never),
      processor.handleProcessScheduled({} as never),
    ]);
    expect(
      (await db.userNotifications.findUniqueOrThrow({ where: { id: notificationId } })).isSent,
    ).toBe(true);
    let events = await db.outboxEvents.findMany({
      where: { aggregateId: notificationId, eventType: { startsWith: 'notification.scheduled.' } },
    });
    expect(events).toHaveLength(2);
    expect(events.every((e) => e.status === 'Pending')).toBe(true);
    fail = false;
    await processor.handleProcessScheduled({} as never);
    await processor.handleProcessScheduled({} as never);
    events = await db.outboxEvents.findMany({
      where: { aggregateId: notificationId, eventType: { startsWith: 'notification.scheduled.' } },
    });
    expect(events).toHaveLength(2);
    expect(jobs.size).toBe(2);
  });
});
