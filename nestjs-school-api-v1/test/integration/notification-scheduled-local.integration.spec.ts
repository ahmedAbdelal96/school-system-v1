import { PrismaClient } from '@prisma/client';
import { config } from 'dotenv';
import { randomUUID } from 'crypto';
import { NotificationRepository } from '../../src/modules/engagement/notifications/repositories/notification.repository';
import { NotificationQueryService } from '../../src/modules/engagement/notifications/services/notification-query.service';
const local = process.env.RUN_LOCAL_NOTIFICATION_INTEGRATION === 'true' ? describe : describe.skip;
local('scheduled notification recipient visibility', () => {
  let prisma: PrismaClient; let userId: string;
  beforeAll(() => { config({ path: '.env', override: true }); const url = new URL(process.env.DATABASE_URL || ''); if (url.hostname !== 'localhost' || url.pathname !== '/smart_school_system') throw Error('Expected local development database'); prisma = new PrismaClient(); });
  afterAll(async () => { if (prisma) { if (userId) await prisma.users.delete({ where: { id: userId } }); await prisma.$disconnect(); } });
  it('hides scheduled notifications from inbox, unread count and mark-all until released', async () => {
    const school = await prisma.schools.findFirstOrThrow({ where: { isDeleted: false }, select: { id: true } });
    const user = await prisma.users.create({ data: { schoolId: school.id, fullName: 'Notification test', passwordHash: 'test-only' } }); userId = user.id;
    const marker = `scheduled-local-${randomUUID()}`;
    const base = { userId, schoolId: school.id, title: marker, body: marker, type: 'System' as const };
    const first = await prisma.userNotifications.create({ data: { ...base, isSent: true } });
    const future = await prisma.userNotifications.create({ data: { ...base, isSent: false, scheduledFor: new Date(Date.now() + 3600000) } });
    const repo = new NotificationRepository(prisma as never, { setContext() {} } as never);
    const service = new NotificationQueryService({ get: jest.fn(), set: jest.fn(), del: jest.fn() } as never, prisma as never, repo, {} as never, { setContext() {} } as never);
    const before = await service.findUserNotifications(userId, { page: 1, limit: 10, search: marker } as never);
    expect(before.data.map((n) => n.id)).toEqual([first.id]); expect(await repo.getUnreadCount(userId)).toBe(1);
    expect(await repo.findByIdAndUser(future.id, userId)).toBeNull();
    await repo.markAllAsRead(userId); expect((await prisma.userNotifications.findUniqueOrThrow({ where: { id: future.id } })).isRead).toBe(false);
    await repo.markAsSent(future.id);
    const after = await service.findUserNotifications(userId, { page: 1, limit: 10, search: marker } as never);
    expect(await repo.findByIdAndUser(future.id, userId)).not.toBeNull();
    expect(after.data.map((n) => n.id)).toContain(future.id); expect(await repo.getUnreadCount(userId)).toBe(1);
  });
});
