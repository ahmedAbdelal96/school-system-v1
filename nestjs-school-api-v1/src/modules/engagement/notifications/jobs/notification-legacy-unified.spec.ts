import { NotificationProcessor } from './notification.processor';

describe('legacy queued notification jobs', () => {
  it('use the common notification service and invalidate the recipient cache', async () => {
    const prisma = { users: { findUnique: jest.fn().mockResolvedValue({ id: 'user', schoolId: 'school', status: 'Active', isDeleted: false }) } };
    const create = jest.fn().mockResolvedValue({ id: 'notification' });
    const invalidateUnreadCountCache = jest.fn();
    const worker = new NotificationProcessor({} as never, prisma as never, {} as never, {} as never, {} as never, {} as never,
      { setContext() {}, log() {}, error() {} } as never, { invalidateUnreadCountCache } as never, undefined, { create } as never);
    const data = { userId: 'user', schoolId: 'school', type: 'System', title: 'Notice', body: 'Body' };
    expect(await worker.handleSendSingle({ id: 'job', data } as never)).toEqual({ notificationId: 'notification', success: true });
    expect(create).toHaveBeenCalledWith(data, { schoolId: 'school' });
    expect(invalidateUnreadCountCache).toHaveBeenCalledWith('user');
  });
});
