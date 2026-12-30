import { MessageStatus } from '../../../../shared/services/message-sender';
import { NotificationProcessor } from './notification.processor';

describe('notification delivery result truth', () => {
  const sender = { sendEmail: jest.fn(), sendSms: jest.fn() };
  const prisma = {
    userNotifications: { findFirst: jest.fn().mockResolvedValue({ id: 'notice' }) },
    users: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ email: 'test@example.com', phone: '12345' }),
    },
  };
  const outbox = { markProcessing: jest.fn(), markCompleted: jest.fn() };
  const logger = { setContext: jest.fn(), debug: jest.fn(), error: jest.fn() };
  const processor = new NotificationProcessor(
    {} as never,
    prisma as never,
    {} as never,
    {} as never,
    outbox as never,
    sender as never,
    logger as never,
  );
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.userNotifications.findFirst.mockResolvedValue({ id: 'notice' });
    prisma.users.findFirst.mockResolvedValue({ email: 'test@example.com', phone: '12345' });
  });
  it('marks an email completed only after a simulated provider success', async () => {
    sender.sendEmail.mockResolvedValue({ status: MessageStatus.SUCCESS });
    await expect(
      processor.handleDeliverEmail({
        data: {
          schoolId: 'school',
          outboxEventId: 'event',
          userId: 'user',
          notificationId: 'notice',
          userEmail: 'test@example.com',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).resolves.toEqual({ delivered: true, channel: 'email' });
    expect(outbox.markProcessing).toHaveBeenCalledWith('event');
    expect(outbox.markCompleted).toHaveBeenCalledWith('event');
  });
  it('does not claim SMS delivery when the simulated provider fails', async () => {
    sender.sendSms.mockResolvedValue({
      status: MessageStatus.FAILED,
      error: 'provider unavailable',
    });
    await expect(
      processor.handleDeliverSms({
        data: {
          schoolId: 'school',
          outboxEventId: 'event',
          userId: 'user',
          notificationId: 'notice',
          userPhone: '12345',
          title: 'Title',
          body: 'Body',
        },
      } as never),
    ).rejects.toThrow('provider unavailable');
    expect(outbox.markCompleted).not.toHaveBeenCalled();
  });
  it('suppresses a queued email when the school has disabled the channel', async () => {
    const disabledOutbox = { markSuppressed: jest.fn() };
    const policy = { get: jest.fn().mockResolvedValue({ notificationEmailEnabled: false }) };
    const worker = new NotificationProcessor({} as never, prisma as never, {} as never, {} as never, disabledOutbox as never, sender as never, logger as never, undefined, policy as never);
    const result = await worker.handleDeliverEmail({ data: { schoolId: 'school', outboxEventId: 'event', notificationId: 'notice', userId: 'user', title: 'Title', body: 'Body' } } as never);
    expect(result).toEqual({ delivered: false, suppressed: true });
    expect(disabledOutbox.markSuppressed).toHaveBeenCalledWith('event');
    expect(sender.sendEmail).not.toHaveBeenCalled();
  });
});
