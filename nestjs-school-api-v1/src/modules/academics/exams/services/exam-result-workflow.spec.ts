import { ExamResultService } from './exam-result.service';
import { ExamResultRepository } from '../repositories/exam-result.repository';

/**
 * Wave zero: an exam result is born draft (family-invisible, no
 * notification), re-recording returns it to draft, and a partial bulk
 * save never invents a zero for a student who was left blank.
 */
describe('ExamResultService (draft gate)', () => {
  const exam = {
    id: 'exam-1',
    schoolId: 'school-1',
    subjectId: 'subject-1',
    classId: 'class-1',
    academicYearId: 'year-1',
    examType: 'Midterm',
    totalMarks: 40,
    passingMarks: 20,
    gradingScaleId: null,
  };

  const makeService = (repository: any) => {
    const prisma: any = {
      $transaction: jest.fn(async (fn: any) => fn({})),
    };
    const logger: any = {
      setContext: jest.fn(),
      log: jest.fn(),
      warn: jest.fn(),
      error: jest.fn(),
    };
    const validation: any = {
      validateExamExists: jest.fn().mockResolvedValue({ exam }),
      validateScore: jest.fn(),
      validateStudentInClass: jest.fn().mockResolvedValue(undefined),
      calculateGrade: jest.fn(),
    };
    return new ExamResultService(prisma, logger, repository, validation);
  };

  const savedRow = (overrides: any = {}) => ({
    id: 'grade-1',
    examId: 'exam-1',
    studentId: 'student-1',
    score: 30,
    maxScore: 40,
    gradeLabel: null,
    gradeLabelAr: null,
    gpaValue: null,
    remarks: null,
    remarksAr: null,
    status: 'draft',
    createdAt: new Date(),
    updatedAt: new Date(),
    students: { users: { fullName: 'Student One' } },
    exams: { name: 'Midterm' },
    ...overrides,
  });

  it('records a result as draft with the exam total as max score', async () => {
    const repository: any = {
      upsert: jest.fn(async (_examId: string, _studentId: string, create: any) =>
        savedRow({ status: 'draft', score: create.score, maxScore: create.maxScore }),
      ),
    };
    const service = makeService(repository);

    const result = await service.recordSingleResult('exam-1', {
      studentId: 'student-1',
      score: 30,
    } as any);

    const createData = repository.upsert.mock.calls[0][2];
    expect(createData.maxScore).toBe(40);
    expect(createData.classId).toBe('class-1');
    expect(result.status).toBe('draft');
    expect(result.totalMarks).toBe(40);
  });

  it('partial bulk save records only entered students — no zero for the blank one', async () => {
    const repository: any = {
      upsert: jest.fn(async (_examId: string, studentId: string, create: any) =>
        savedRow({ studentId, score: create.score }),
      ),
    };
    const service = makeService(repository);

    // The roster has student-1 and student-2; only student-1 was entered.
    // The client omits blank rows, and the service must not invent a
    // zero-score row for student-2.
    const result = await service.recordBulkResults('exam-1', {
      results: [{ studentId: 'student-1', score: 30 }],
    } as any);

    expect(result.successCount).toBe(1);
    expect(repository.upsert).toHaveBeenCalledTimes(1);
    expect(repository.upsert.mock.calls[0][1]).toBe('student-1');
    const scores = repository.upsert.mock.calls.map((call: any[]) => call[2].score);
    expect(scores).not.toContain(0);
  });
});

describe('ExamResultRepository (draft gate)', () => {
  it('creates with status draft', async () => {
    const client: any = {
      grades: { create: jest.fn(async ({ data }: any) => ({ id: 'g1', ...data })) },
    };
    const repository = new ExamResultRepository({} as any);

    await repository.create(
      {
        schoolId: 'school-1',
        examId: 'exam-1',
        studentId: 'student-1',
        subjectId: 'subject-1',
        classId: 'class-1',
        academicYearId: 'year-1',
        score: 30,
        maxScore: 40,
      },
      client,
    );

    expect(client.grades.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: 'draft', maxScore: 40, classId: 'class-1' }),
      }),
    );
  });

  it('re-recording a published result returns it to draft and clears stamps', async () => {
    const client: any = {
      grades: {
        findFirst: jest.fn().mockResolvedValue({ id: 'g1', status: 'published' }),
        update: jest.fn(async ({ data }: any) => ({ id: 'g1', ...data })),
      },
    };
    const repository = new ExamResultRepository({} as any);

    await repository.upsert(
      'exam-1',
      'student-1',
      {
        schoolId: 'school-1',
        examId: 'exam-1',
        studentId: 'student-1',
        subjectId: 'subject-1',
        academicYearId: 'year-1',
        score: 35,
      },
      { score: 35 },
      client,
    );

    expect(client.grades.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          score: 35,
          status: 'draft',
          approvedBy: null,
          approvedAt: null,
          publishedBy: null,
          publishedAt: null,
        }),
      }),
    );
  });
});
