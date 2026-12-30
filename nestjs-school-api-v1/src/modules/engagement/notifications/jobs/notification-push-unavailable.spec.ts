import { NotificationProcessor } from './notification.processor';

describe('Push delivery without a provider', () => {
  it('records explicit not-configured state and never marks delivered', async () => {
    const outbox = {
      markProcessing: jest.fn(),
      markCompleted: jest.fn(),
      markNotConfigured: jest.fn(),
    };
    const logger = { setContext: jest.fn(), debug: jest.fn() };
    const prisma = {
      userNotifications: { findFirst: jest.fn().mockResolvedValue({ id: 'n' }) },
      users: { findFirst: jest.fn().mockResolvedValue({ email: null, phone: null }) },
    };
    const processor = new NotificationProcessor({} as any, prisma as any, {} as any, {} as any, outbox as any, {} as any, logger as any);
    await expect(
      processor.handleDeliverPush({ data: { schoolId: 'school', notificationId: 'n', userId: 'user', outboxEventId: 'event' } } as any),
    ).resolves.toEqual({ delivered: false, channel: 'push', notConfigured: true });
    expect(outbox.markProcessing).toHaveBeenCalledWith('event');
    expect(outbox.markNotConfigured).toHaveBeenCalledWith(
      'event',
      expect.stringContaining('not configured'),
    );
    expect(outbox.markCompleted).not.toHaveBeenCalled();
  });
});
