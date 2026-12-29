import { NotFoundException } from '@nestjs/common';
import { NotificationPolicyService } from './notification-policy.service';

describe('school notification policy', () => {
  const first = { notificationInAppEnabled: true, notificationPushEnabled: false, notificationEmailEnabled: false, notificationSmsEnabled: false };
  const second = { ...first, notificationEmailEnabled: true };
  it('keeps school policies separate, caches reads, and refreshes immediately after an update', async () => {
    const rows = new Map([['a', first], ['b', second]]);
    const prisma = { schoolSettings: {
      findUnique: jest.fn(async ({ where }) => rows.get(where.schoolId) ?? null),
      updateMany: jest.fn(async ({ where, data }) => {
        const value = rows.get(where.schoolId);
        if (!value) return { count: 0 };
        rows.set(where.schoolId, { ...value, ...data });
        return { count: 1 };
      }),
    } };
    const service = new NotificationPolicyService(prisma as any);
    expect(await service.get('a')).toEqual(first);
    expect(await service.get('a')).toEqual(first);
    expect(prisma.schoolSettings.findUnique).toHaveBeenCalledTimes(1);
    expect(await service.get('b')).toEqual(second);
    expect(await service.update('a', { notificationSmsEnabled: true })).toEqual({ ...first, notificationSmsEnabled: true });
    expect(await service.get('b')).toEqual(second);
    await expect(service.get('missing')).rejects.toBeInstanceOf(NotFoundException);
  });
});
