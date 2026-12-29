import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { HomeworkSubmissionService } from './homework-submission.service';

describe('HomeworkSubmissionService', () => {
  let service: HomeworkSubmissionService;
  let prisma: any;
  let logger: any;
  let submissionRepository: any;
  let validationService: any;

  it('maps the student code with both localized names', () => {
    const mapper = new HomeworkSubmissionService({} as any, { setContext: jest.fn() } as any, {} as any, {} as any);
    const result = (mapper as any).mapToEntity({ student: { studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } });
    expect(result).toEqual(expect.objectContaining({ studentCode: 'ST-000001', studentName: 'Student', studentNameAr: 'الطالب' }));
  });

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

    submissionRepository = {
      findByStudent: jest.fn().mockResolvedValue([]),
      findById: jest.fn(),
    };

    validationService = {
      validateStudentExists: jest.fn().mockResolvedValue({
        classId: 'class-1',
        schoolId: 'school-a',
      }),
      validateStudent: jest.fn().mockResolvedValue({
        id: 'student-a',
        userId: 'student-user-a',
        schoolId: 'school-a',
        classId: 'class-1',
      }),
    };

    service = new HomeworkSubmissionService(
      prisma,
      logger,
      submissionRepository,
      validationService,
    );
  });

  it('prevents parents from reading submissions for an unlinked child', async () => {
    prisma.parentStudents.findFirst.mockResolvedValue(null);

    await expect(
      service.getByStudent('student-foreign', 'school-a', {
        sub: 'parent-user-1',
        schoolId: 'school-a',
        roles: ['Parent'],
        personas: ['Parent'],
        activePersona: 'Parent',
        tokenVersion: 1,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("returns only the authenticated student's submission", async () => {
    submissionRepository.findById.mockResolvedValue({
      id: 'submission-a',
      schoolId: 'school-a',
      homeworkId: 'homework-a',
      studentId: 'student-a',
      submissionUrl: null,
      submittedText: 'answer',
      submittedAt: new Date('2026-09-21T10:00:00.000Z'),
      marksObtained: null,
      feedback: null,
      gradedBy: null,
      gradedAt: null,
      isLate: false,
      createdAt: new Date('2026-09-21T10:00:00.000Z'),
      updatedAt: new Date('2026-09-21T10:00:00.000Z'),
      student: null,
      homework: null,
      grader: null,
    });

    await expect(
      service.findOneForStudent('submission-a', 'student-user-a', 'school-a'),
    ).resolves.toMatchObject({
      id: 'submission-a',
      studentId: 'student-a',
    });
  });

  it("hides another student's submission from the authenticated student", async () => {
    submissionRepository.findById.mockResolvedValue({
      id: 'submission-b',
      schoolId: 'school-a',
      homeworkId: 'homework-a',
      studentId: 'student-b',
    });

    await expect(
      service.findOneForStudent('submission-b', 'student-user-a', 'school-a'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
