import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { NotificationPolicyService } from '../../src/modules/engagement/notifications/services/notification-policy.service';

const local = process.env.RUN_LOCAL_NOTIFICATION_INTEGRATION === 'true' ? describe : describe.skip;
local('notification school policies in the existing local database', () => {
  let db: PrismaClient;
  beforeAll(() => {
    config({ path: '.env', override: true });
    const url = new URL(process.env.DATABASE_URL || '');
    if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw Error('Expected local development database');
    db = new PrismaClient();
  });
  afterAll(async () => { await db?.$disconnect(); });

  it('persists different policies for two schools and invalidates the local cache', async () => {
    const schools = await db.schoolSettings.findMany({ take: 2, orderBy: { schoolId: 'asc' } });
    expect(schools).toHaveLength(2);
    const [a, b] = schools;
    const service = new NotificationPolicyService(db as any);
    try {
      await service.update(a.schoolId, { notificationEmailEnabled: true });
      await service.update(b.schoolId, { notificationEmailEnabled: false });
      expect((await service.get(a.schoolId)).notificationEmailEnabled).toBe(true);
      expect((await service.get(b.schoolId)).notificationEmailEnabled).toBe(false);
      await service.update(a.schoolId, { notificationEmailEnabled: false });
      expect((await service.get(a.schoolId)).notificationEmailEnabled).toBe(false);
    } finally {
      await db.schoolSettings.update({ where: { schoolId: a.schoolId }, data: { notificationEmailEnabled: a.notificationEmailEnabled } });
      await db.schoolSettings.update({ where: { schoolId: b.schoolId }, data: { notificationEmailEnabled: b.notificationEmailEnabled } });
    }
  });
});
