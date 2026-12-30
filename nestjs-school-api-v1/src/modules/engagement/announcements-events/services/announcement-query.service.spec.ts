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
      { id: 'a-open', audience: null, announcementStatus: 'Published' },
      { id: 'a-class', audience: { classes: ['class-allowed'] }, announcementStatus: 'Published' },
      { id: 'a-deny', audience: { roles: ['Parent'] }, announcementStatus: 'Published' },
      { id: 'a-draft', audience: null, announcementStatus: 'Draft' },
    ]);

    const result = await service.findUnread('school-1', 'user-student-1', 10, {
      id: 'user-student-1',
      schoolId: 'school-1',
      roles: ['Student'],
    });

    expect(result.map((item) => item.id)).toEqual(['a-open', 'a-class']);
  });

  it('forces published-only for a student even when the client asks for drafts', async () => {
    const { service, repositoryMock } = createService();
    repositoryMock.findAll.mockResolvedValue({ data: [], total: 0 });

    await service.findAll({
      schoolId: 'school-1',
      announcementStatus: 'Draft' as never,
      publishedOnly: false,
      currentUser: { id: 'user-student-1', schoolId: 'school-1', roles: ['Student'] },
    });

    expect(repositoryMock.findAll).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-1',
        announcementStatus: 'Published',
        publishedOnly: true,
        includeDeleted: false,
      }),
      1,
      20,
    );
  });

  it('forces published-only for parent and teacher, but not for Admin', async () => {
    const { service, repositoryMock } = createService();
    repositoryMock.findAll.mockResolvedValue({ data: [], total: 0 });

    for (const role of ['Parent', 'Teacher']) {
      await service.findAll({
        schoolId: 'school-1',
        currentUser: { id: 'user-1', schoolId: 'school-1', roles: [role] },
      });
      expect(repositoryMock.findAll).toHaveBeenLastCalledWith(
        expect.objectContaining({ announcementStatus: 'Published', publishedOnly: true }),
        1,
        20,
      );
    }

    await service.findAll({
      schoolId: 'school-1',
      announcementStatus: 'Draft' as never,
      currentUser: { id: 'admin-1', schoolId: 'school-1', roles: ['Admin'] },
    });
    expect(repositoryMock.findAll).toHaveBeenLastCalledWith(
      expect.objectContaining({ announcementStatus: 'Draft', publishedOnly: undefined }),
      1,
      20,
    );
  });

  it('hides a draft announcement from a student opening it directly', async () => {
    const { service, validationServiceMock, repositoryMock } = createService();
    validationServiceMock.validateExists.mockResolvedValue({
      id: 'a-draft',
      audience: null,
      announcementStatus: 'Draft',
    });

    await expect(
      service.findById('a-draft', 'school-1', 'user-student-1', {
        id: 'user-student-1',
        schoolId: 'school-1',
        roles: ['Student'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(repositoryMock.incrementViewCount).not.toHaveBeenCalled();
  });

  it('hides published announcements outside their publish/expire window from students', async () => {
    const { service, validationServiceMock } = createService();
    const student = { id: 'user-student-1', schoolId: 'school-1', roles: ['Student'] };

    validationServiceMock.validateExists.mockResolvedValue({
      id: 'a-future',
      audience: null,
      announcementStatus: 'Published',
      publishAt: new Date(Date.now() + 60_000),
    });
    await expect(service.findById('a-future', 'school-1', student.id, student)).rejects.toBeInstanceOf(
      ForbiddenException,
    );

    validationServiceMock.validateExists.mockResolvedValue({
      id: 'a-expired',
      audience: null,
      announcementStatus: 'Published',
      expireAt: new Date(Date.now() - 60_000),
    });
    await expect(service.findById('a-expired', 'school-1', student.id, student)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('still lets Admin open a draft announcement', async () => {
    const { service, validationServiceMock, repositoryMock, readStatusRepositoryMock } =
      createService();
    validationServiceMock.validateExists.mockResolvedValue({
      id: 'a-draft',
      audience: null,
      announcementStatus: 'Draft',
      schoolId: 'school-1',
    });
    readStatusRepositoryMock.findByAnnouncementAndUser.mockResolvedValue({ id: 'read-1' });
    repositoryMock.incrementViewCount.mockResolvedValue(undefined);

    await expect(
      service.findById('a-draft', 'school-1', 'admin-1', {
        id: 'admin-1',
        schoolId: 'school-1',
        roles: ['Admin'],
      }),
    ).resolves.toEqual(expect.objectContaining({ id: 'a-draft' }));
  });

  it('filters drafts out of pinned announcements for a student', async () => {
    const { service, repositoryMock } = createService();
    repositoryMock.findPinned.mockResolvedValue([
      { id: 'a-published', audience: null, announcementStatus: 'Published' },
      { id: 'a-draft', audience: null, announcementStatus: 'Draft' },
    ]);

    const result = await service.findPinned('school-1', 5, {
      id: 'user-student-1',
      schoolId: 'school-1',
      roles: ['Student'],
    });

    expect(result.map((item) => item.id)).toEqual(['a-published']);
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
