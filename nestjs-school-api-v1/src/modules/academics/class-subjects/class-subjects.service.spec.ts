import { ClassSubjectsService } from './class-subjects.service';

describe('ClassSubjectsService', () => {
  let service: ClassSubjectsService;
  let prisma: any;

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn((callback: (tx: any) => unknown) => callback(prisma)),
      countersService: { incrementCounters: jest.fn() },
      schools: {
        findUnique: jest.fn().mockResolvedValue({ id: 'school-a', isDeleted: false }),
      },
      classes: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'class-1', schoolId: 'school-a', isDeleted: false }),
        findFirst: jest.fn().mockResolvedValue({ gradeLevelId: 'grade-1' }),
      },
      subjects: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ id: 'subject-1', schoolId: 'school-a', isDeleted: false }),
      },
      users: {
        findUnique: jest.fn().mockResolvedValue({ id: 'teacher-1', isDeleted: false }),
      },
      teachers: {
        findFirst: jest.fn().mockResolvedValue({ userId: 'teacher-1' }),
      },
      academicYears: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
      },
      academicTerms: {
        findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }),
      },
      gradeLevelCurriculum: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      classSubjects: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({
          id: 'cs-1',
          classId: 'class-1',
          schoolId: 'school-a',
          subjectId: 'subject-1',
          teacherId: 'teacher-1',
        }),
        findMany: jest.fn().mockResolvedValue([]),
        count: jest.fn().mockResolvedValue(0),
        findUnique: jest.fn().mockResolvedValue({
          id: 'cs-1',
          schoolId: 'school-a',
          classes: { schoolId: 'school-a' },
        }),
        update: jest.fn().mockResolvedValue({ id: 'cs-1' }),
        delete: jest.fn().mockResolvedValue({ id: 'cs-1' }),
      },
    };

    service = new ClassSubjectsService(prisma, {
      incrementCounters: jest.fn(),
    } as any);
  });

  it('uses request school scope over dto schoolId when creating assignments', async () => {
    await service.create(
      {
        classId: 'class-1',
        schoolId: 'school-a',
        subjectId: 'subject-1',
        teacherId: 'teacher-1',
      } as any,
      'school-a',
    );

    expect(prisma.classSubjects.create).toHaveBeenCalledWith(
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

    expect(prisma.classSubjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId: 'school-a',
        }),
      }),
    );
  });
});
