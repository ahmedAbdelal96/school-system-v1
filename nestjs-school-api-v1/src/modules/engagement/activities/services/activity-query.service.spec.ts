import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { ActivityQueryService } from './activity-query.service';

describe('ActivityQueryService', () => {
  let service: ActivityQueryService;
  let prisma: any;
  let logger: any;
  let activityRepository: any;
  let registrationRepository: any;
  let attendanceRepository: any;
  let feedbackRepository: any;
  let validationService: any;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest.fn(),
      },
      parentStudents: {
        findFirst: jest.fn(),
      },
      activityRegistrations: {
        count: jest.fn(),
      },
      activityAttendance: {
        aggregate: jest.fn(),
        findMany: jest.fn(),
      },
      activityFeedback: {
        aggregate: jest.fn(),
      },
    };

    logger = {
      setContext: jest.fn(),
      log: jest.fn(),
    };

    activityRepository = {};
    registrationRepository = {
      findMany: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    attendanceRepository = {
      findMany: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    feedbackRepository = {
      findMany: jest.fn().mockResolvedValue({ data: [], total: 0 }),
    };
    validationService = {};

    service = new ActivityQueryService(
      prisma,
      logger,
      activityRepository,
      registrationRepository,
      attendanceRepository,
      feedbackRepository,
      validationService,
    );
  });

  it('prevents a student from querying another student activity registrations', async () => {
    await expect(
      service.getActivityRegistrations(
        { studentId: 'student-b' } as any,
        'school-a',
        { sub: 'student-a', roles: ['Student'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('includes the student code and bilingual names in registration details', () => {
    const row = (service as any).mapRegistrationToEntity({ id: 'reg', studentId: 'student', schoolId: 'school', activityId: 'activity', students: { id: 'student', studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } });
    expect(row.student).toEqual(expect.objectContaining({ studentCode: 'ST-000001', fullName: 'Student', nameAr: 'الطالب' }));
  });

  it('prevents a parent from querying an unlinked child attendance', async () => {
    prisma.students.findFirst.mockResolvedValue({ id: 'student-profile-1' });
    prisma.parentStudents.findFirst.mockResolvedValue(null);

    await expect(
      service.getActivityAttendance(
        { studentId: 'student-user-1' } as any,
        'school-a',
        { sub: 'parent-user-1', roles: ['Parent'] },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects parent access when target student is outside the scoped school', async () => {
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.getActivityRegistrations(
        { studentId: 'student-user-2' } as any,
        'school-a',
        { sub: 'parent-user-1', roles: ['Parent'] },
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
