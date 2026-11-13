import { EventQueryService } from './event-query.service';

describe('EventQueryService pagination guards', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const repositoryMock = {
      findAll: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      findUpcoming: jest.fn().mockResolvedValue([]),
      findByMonth: jest.fn().mockResolvedValue([]),
      findByDateRange: jest.fn().mockResolvedValue([]),
      getStatistics: jest.fn(),
      count: jest.fn(),
    };
    const commentRepositoryMock = {
      findByEvent: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    const reactionRepositoryMock = { countByType: jest.fn(), findByEventAndUser: jest.fn() };
    const rsvpRepositoryMock = {
      findByEvent: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      countByStatus: jest.fn(),
    };
    const attendeeRepositoryMock = {
      findByEvent: jest.fn().mockResolvedValue({ data: [], total: 0 }),
      countByEvent: jest.fn(),
      countCheckedIn: jest.fn(),
    };
    const validationServiceMock = {
      validateExists: jest.fn().mockResolvedValue({ id: 'event-1', schoolId: 'school-1' }),
    };

    const service = new EventQueryService(
      repositoryMock as any,
      commentRepositoryMock as any,
      reactionRepositoryMock as any,
      rsvpRepositoryMock as any,
      attendeeRepositoryMock as any,
      validationServiceMock as any,
      loggerMock as any,
    );

    return {
      service,
      repositoryMock,
      rsvpRepositoryMock,
      commentRepositoryMock,
    };
  };

  it('clamps upcoming limit to max 100', async () => {
    const { service, repositoryMock } = createService();
    await service.findUpcoming('school-1', 5000);
    expect(repositoryMock.findUpcoming).toHaveBeenCalledWith('school-1', 100);
  });

  it('normalizes invalid page/limit values in RSVP listing', async () => {
    const { service, rsvpRepositoryMock } = createService();
    await service.getRsvps('event-1', -10, 0);
    expect(rsvpRepositoryMock.findByEvent).toHaveBeenCalledWith(
      'school-1',
      'event-1',
      undefined,
      1,
      1,
    );
  });

  it('normalizes invalid page/limit values in findAll', async () => {
    const { service, repositoryMock } = createService();
    await service.findAll({ schoolId: 'school-1', page: -3, limit: 0 });
    expect(repositoryMock.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: 'school-1' }),
      1,
      1,
    );
  });

  it('caps comments limit to max 100', async () => {
    const { service, commentRepositoryMock } = createService();
    await service.getComments('event-1', 1, 1000);
    expect(commentRepositoryMock.findByEvent).toHaveBeenCalledWith(
      'school-1',
      'event-1',
      expect.anything(),
      1,
      100,
    );
  });
});
