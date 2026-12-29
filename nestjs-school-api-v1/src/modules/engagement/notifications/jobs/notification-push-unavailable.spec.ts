import { NotificationProcessor } from './notification.processor';

describe('Push delivery without a provider', () => {
  it('fails the job and does not mark the outbox as delivered', async () => {
    const outbox = { markProcessing: jest.fn(), markCompleted: jest.fn() };
    const logger = { setContext: jest.fn(), debug: jest.fn() };
    const processor = new NotificationProcessor({} as any, {} as any, {} as any, {} as any, outbox as any, {} as any, logger as any);
    await expect(processor.handleDeliverPush({ data: { notificationId: 'n', outboxEventId: 'event' } } as any)).rejects.toThrow('not configured');
    expect(outbox.markProcessing).toHaveBeenCalledWith('event');
    expect(outbox.markCompleted).not.toHaveBeenCalled();
  });
});
