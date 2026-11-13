import { TeacherSubjectsService } from './teacher-subjects.service';

describe('TeacherSubjectsService', () => {
  let service: TeacherSubjectsService;
  let prisma: any;
  let logger: any;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((callback: (tx: any) => unknown) => callback(prisma)),
      countersService: { incrementCounters: jest.fn() },
      schools: {
        findUnique: jest.fn().mockResolvedValue({ id: 'school-a' }),
      },
      teachers: {
        findFirst: jest.fn().mockResolvedValue({
          userId: 'teacher-1',
          users: { fullName: 'Teacher One' },
        }),
      },
      subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'subject-1', name: 'Math' }),
      },
      teacherSubjects: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'ts-1',
          schoolId: 'school-a',
        }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue({
          id: 'ts-1',
          schoolId: 'school-a',
          isDeleted: false,
        }),
        update: jest.fn().mockResolvedValue({ id: 'ts-1', schoolId: 'school-a' }),
      },
    };

    logger = {
      setContext: jest.fn(),
      info: jest.fn(),
      log: jest.fn(),
      error: jest.fn(),
    };

    service = new TeacherSubjectsService(prisma, logger, {
      incrementCounters: jest.fn(),
    } as any);
  });

  it('uses request school scope over dto schoolId when creating assignments', async () => {
    await service.create(
      {
        teacherId: 'teacher-1',
        subjectId: 'subject-1',
        schoolId: 'school-a',
      } as any,
      'school-a',
    );

    expect(prisma.teacherSubjects.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          schoolId: 'school-a',
        }),
      }),
    );
  });

  it('uses request school scope over query schoolId in list queries', async () => {
    await service.findAll(
      {
        schoolId: 'school-b',
        page: 1,
        limit: 10,
      } as any,
      'school-a',
    );

    expect(prisma.teacherSubjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-a',
        }),
      }),
    );
  });
});
