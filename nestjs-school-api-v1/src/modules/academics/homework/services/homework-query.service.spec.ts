import { ForbiddenException } from '@nestjs/common';
import { HomeworkQueryService } from './homework-query.service';

describe('HomeworkQueryService', () => {
  let service: HomeworkQueryService;
  let prisma: any;
  let logger: any;
  let homeworkRepository: any;
  let submissionRepository: any;
  let validationService: any;

  beforeEach(() => {
    prisma = {
      students: {
        findFirst: jest.fn(),
      },
      parentStudents: {
        findFirst: jest.fn(),
      },
    };

    logger = {
      setContext: jest.fn(),
      log: jest.fn(),
    };

    homeworkRepository = {
      findByClass: jest.fn().mockResolvedValue([]),
      findUpcomingForStudent: jest.fn().mockResolvedValue([]),
      findOverdueForStudent: jest.fn().mockResolvedValue([]),
    };

    submissionRepository = {};

    validationService = {
      validateStudentExists: jest.fn().mockResolvedValue({
        classId: 'class-1',
        schoolId: 'school-a',
      }),
    };

    service = new HomeworkQueryService(
      prisma,
      logger,
      homeworkRepository,
      submissionRepository,
      validationService,
    );
  });

  it('prevents parents from reading homework for an unlinked child', async () => {
    prisma.parentStudents.findFirst.mockResolvedValue(null);

    await expect(
      service.findByStudent('student-foreign', 'school-a', {
        sub: 'parent-user-1',
        schoolId: 'school-a',
        roles: ['Parent'],
        personas: ['Parent'],
        activePersona: 'Parent',
        tokenVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
