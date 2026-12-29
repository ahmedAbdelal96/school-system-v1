import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { NotificationService } from '../../src/modules/engagement/notifications/services/notification.service';
import { NotificationRepository } from '../../src/modules/engagement/notifications/repositories/notification.repository';

const local = process.env.RUN_LOCAL_NOTIFICATION_INTEGRATION === 'true' ? describe : describe.skip;
local('immediate notification outbox transaction', () => {
  let db: PrismaClient;
  let userId: string;
  let schoolId: string;
  const logger = { setContext() {}, log() {} };
  beforeAll(async () => {
    config({ path: '.env', override: true });
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw Error('Expected local development database');
    db = new PrismaClient();
    schoolId = (await db.schoolSettings.findFirstOrThrow()).schoolId;
    userId = (await db.users.create({ data: { schoolId, fullName: 'Notification outbox test', passwordHash: 'test-only' } })).id;
  });
  afterAll(async () => {
    if (userId) {
      const rows = await db.userNotifications.findMany({ where: { userId }, select: { id: true } });
      await db.outboxEvents.deleteMany({ where: { aggregateId: { in: rows.map((r) => r.id) }, eventType: { startsWith: 'notification.delivery.' } } });
      await db.users.delete({ where: { id: userId } });
    }
    await db?.$disconnect();
  });
  it('commits the notification and enabled channel event together without Redis', async () => {
    const service = new NotificationService(db as never, new NotificationRepository(db as never, logger as never),
      { validateUserExists: async () => ({ schoolId }) } as never, logger as never,
      { incrementCounters: async () => {} } as never,
      { get: async () => ({ notificationEmailEnabled: true, notificationSmsEnabled: false, notificationPushEnabled: false }) } as never);
    const result = await service.create({ userId, type: 'System' as never, title: 'Outbox test', body: 'Test', sendEmailEnabled: true, sendSmsEnabled: true }, { schoolId });
    const events = await db.outboxEvents.findMany({ where: { aggregateId: result.id } });
    expect(events.map((e) => e.eventType)).toEqual(['notification.delivery.email']);
    expect(await db.userNotifications.findUnique({ where: { id: result.id } })).not.toBeNull();
  });
  it('rolls back the notification when its transactional counter fails', async () => {
    const service = new NotificationService(db as never, new NotificationRepository(db as never, logger as never),
      { validateUserExists: async () => ({ schoolId }) } as never, logger as never,
      { incrementCounters: async () => { throw Error('counter failure'); } } as never,
      { get: async () => ({ notificationEmailEnabled: true }) } as never);
    await expect(service.create({ userId, type: 'System' as never, title: 'Must roll back', body: 'Test', sendEmailEnabled: true }, { schoolId })).rejects.toThrow('counter failure');
    expect(await db.userNotifications.count({ where: { userId, title: 'Must roll back' } })).toBe(0);
  });
  it('hides newly created in-app notifications when disabled while retaining enabled external delivery', async () => {
    const repository = new NotificationRepository(db as never, logger as never);
    const service = new NotificationService(db as never, repository,
      { validateUserExists: async () => ({ schoolId }) } as never, logger as never,
      { incrementCounters: async () => {} } as never,
      { get: async () => ({ notificationInAppEnabled: false, notificationEmailEnabled: true }) } as never);
    const result = await service.create({ userId, type: 'System' as never, title: 'Hidden notice', body: 'Test', sendEmailEnabled: true }, { schoolId });
    expect(await repository.findByIdAndUser(result.id, userId)).toBeNull();
    expect((await db.userNotifications.findUniqueOrThrow({ where: { id: result.id } })).inAppVisible).toBe(false);
    expect(await db.outboxEvents.count({ where: { aggregateId: result.id, eventType: 'notification.delivery.email' } })).toBe(1);
  });
  it('uses the school channels when a domain event does not specify channels', async () => {
    const service = new NotificationService(db as never, new NotificationRepository(db as never, logger as never),
      { validateUserExists: async () => ({ schoolId }) } as never, logger as never,
      { incrementCounters: async () => {} } as never,
      { get: async () => ({ notificationInAppEnabled: true, notificationEmailEnabled: true, notificationSmsEnabled: false, notificationPushEnabled: false }) } as never);
    const result = await service.create({ userId, type: 'System' as never, title: 'Default channels', body: 'Test' }, { schoolId });
    const events = await db.outboxEvents.findMany({ where: { aggregateId: result.id } });
    expect(events.map((event) => event.eventType)).toEqual(['notification.delivery.email']);
  });
});
