import { ForbiddenException } from '@nestjs/common';
import { AttendanceQueryService } from './attendance-query.service';

describe('AttendanceQueryService', () => {
  let service: AttendanceQueryService;
  let prisma: any;
  let repository: any;
  let cacheManager: any;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest.fn(),
      },
      parentStudents: {
        findMany: jest.fn(),
      },
    };

    repository = {
      findStudentCurrentLocation: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      count: jest.fn().mockResolvedValue(0),
      findById: jest.fn().mockResolvedValue(null),
      findActiveSessions: jest.fn().mockResolvedValue([]),
      countStudentsByLocation: jest.fn().mockResolvedValue([]),
      getStatistics: jest.fn().mockResolvedValue({
        totalCheckIns: 0,
        totalCheckOuts: 0,
        activeStudents: 0,
      }),
    };

    cacheManager = {
      get: jest.fn().mockResolvedValue(undefined),
      set: jest.fn().mockResolvedValue(undefined),
    };

    service = new AttendanceQueryService(prisma, repository, cacheManager);
  });

  it('resolves the current student profile before reading student current location', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-profile-a' });

    await service.getStudentCurrentLocation('student-profile-a', 'school-a', {
      sub: 'student-user-a',
      roles: ['Student'],
    });

    expect(repository.findStudentCurrentLocation).toHaveBeenCalledWith(
      'student-profile-a',
      'school-a',
    );
  });

  it('scopes parent attendance list queries to linked children only', async () => {
    prisma.parentStudents.findMany.mockResolvedValue([
      { studentId: 'student-1' },
      { studentId: 'student-2' },
    ]);

    await service.findAll(
      { schoolId: 'school-a' },
      { page: 1, limit: 10 },
      { sub: 'parent-user-a', roles: ['Parent'] },
    );

    expect(repository.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-a',
        studentId: { in: ['student-1', 'student-2'] },
      }),
      0,
      10,
      expect.any(Object),
      undefined,
    );
    expect(repository.count).toHaveBeenCalledWith(
      expect.objectContaining({
        schoolId: 'school-a',
        studentId: { in: ['student-1', 'student-2'] },
      }),
      undefined,
    );
  });

  it('prevents a parent from reading an attendance record for an unlinked child', async () => {
    repository.findById.mockResolvedValue({
      id: 'attendance-1',
      schoolId: 'school-a',
      studentId: 'student-foreign',
    });
    prisma.parentStudents.findMany.mockResolvedValue([{ studentId: 'student-allowed' }]);

    await expect(
      service.findOne('attendance-1', false, 'school-a', {
        sub: 'parent-user-a',
        roles: ['Parent'],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
