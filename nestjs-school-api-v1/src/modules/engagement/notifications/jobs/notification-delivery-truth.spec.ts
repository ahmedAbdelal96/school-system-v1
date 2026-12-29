import { MessageStatus } from '../../../../shared/services/message-sender';
import { NotificationProcessor } from './notification.processor';

describe('notification delivery result truth', () => {
  const sender = { sendEmail: jest.fn(), sendSms: jest.fn() };
  const outbox = { markProcessing: jest.fn(), markCompleted: jest.fn() };
  const logger = { setContext: jest.fn(), debug: jest.fn(), error: jest.fn() };
  const processor = new NotificationProcessor(
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    outbox as never,
    sender as never,
    logger as never,
  );
  beforeEach(() => jest.clearAllMocks());
  it('marks an email completed only after a simulated provider success', async () => {
    sender.sendEmail.mockResolvedValue({ status: MessageStatus.SUCCESS });
    await expect(
      processor.handleDeliverEmail({
        data: {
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
});
