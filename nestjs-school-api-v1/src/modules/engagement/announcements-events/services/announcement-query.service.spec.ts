import { ForbiddenException } from '@nestjs/common';
import { AnnouncementQueryService } from './announcement-query.service';

describe('AnnouncementQueryService audience + unread logic', () => {
  const loggerMock = {
    setContext: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const createService = () => {
    const prismaMock = {
      students: { findFirst: jest.fn() },
      parents: { findFirst: jest.fn() },
    };
    const repositoryMock = {
      findAll: jest.fn(),
      findPinned: jest.fn(),
      getStatistics: jest.fn(),
      count: jest.fn(),
      incrementViewCount: jest.fn(),
    };
    const readStatusRepositoryMock = {
      findByAnnouncementAndUser: jest.fn(),
      create: jest.fn(),
      findUnreadForUser: jest.fn(),
      countByAnnouncement: jest.fn(),
    };
    const commentRepositoryMock = { findByAnnouncement: jest.fn() };
    const reactionRepositoryMock = { countByType: jest.fn(), findByAnnouncementAndUser: jest.fn() };
    const validationServiceMock = { validateExists: jest.fn() };

    const service = new AnnouncementQueryService(
      prismaMock as any,
      repositoryMock as any,
      readStatusRepositoryMock as any,
      commentRepositoryMock as any,
      reactionRepositoryMock as any,
      validationServiceMock as any,
      loggerMock as any,
    );

    return {
      service,
      prismaMock,
      repositoryMock,
      readStatusRepositoryMock,
      validationServiceMock,
    };
  };

  it('blocks student from opening announcement outside audience targeting', async () => {
    const { service, prismaMock, validationServiceMock } = createService();
    validationServiceMock.validateExists.mockResolvedValue({
      id: 'a-1',
      audience: { roles: ['Teacher'] },
    });
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-profile-1',
      classId: 'class-1',
      gradeLevelId: 'grade-1',
    });
    prismaMock.parents.findFirst.mockResolvedValue(null);

    await expect(
      service.findById('a-1', 'school-1', 'user-student-1', {
        id: 'user-student-1',
        schoolId: 'school-1',
        roles: ['Student'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns only announcements readable by current user in unread list', async () => {
    const { service, prismaMock, readStatusRepositoryMock } = createService();
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-profile-1',
      classId: 'class-allowed',
      gradeLevelId: 'grade-1',
    });
    prismaMock.parents.findFirst.mockResolvedValue(null);
    readStatusRepositoryMock.findUnreadForUser.mockResolvedValue([
      { id: 'a-open', audience: null },
      { id: 'a-class', audience: { classes: ['class-allowed'] } },
      { id: 'a-deny', audience: { roles: ['Parent'] } },
    ]);

    const result = await service.findUnread('school-1', 'user-student-1', 10, {
      id: 'user-student-1',
      schoolId: 'school-1',
      roles: ['Student'],
    });

    expect(result.map((item) => item.id)).toEqual(['a-open', 'a-class']);
  });

  it('normalizes invalid pagination values in findAll', async () => {
    const { service, repositoryMock } = createService();
    repositoryMock.findAll.mockResolvedValue({ data: [], total: 0 });

    await service.findAll({
      schoolId: 'school-1',
      page: -5,
      limit: 0,
    });

    expect(repositoryMock.findAll).toHaveBeenCalledWith(
      expect.objectContaining({ schoolId: 'school-1' }),
      1,
      1,
    );
  });

  it('caps pinned announcements limit to 100', async () => {
    const { service, repositoryMock } = createService();
    repositoryMock.findPinned.mockResolvedValue([]);

    await service.findPinned('school-1', 1000);

    expect(repositoryMock.findPinned).toHaveBeenCalledWith('school-1', 100);
  });

  it('caps unread fetch window when limit is too large', async () => {
    const { service, readStatusRepositoryMock } = createService();
    readStatusRepositoryMock.findUnreadForUser.mockResolvedValue([]);

    await service.findUnread('school-1', 'user-1', 5000);

    expect(readStatusRepositoryMock.findUnreadForUser).toHaveBeenCalledWith(
      'school-1',
      'user-1',
      300,
    );
  });
});
