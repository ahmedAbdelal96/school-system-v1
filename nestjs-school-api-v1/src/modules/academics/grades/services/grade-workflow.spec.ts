import { GradeService } from './grade.service';
import { GradeValidationService } from './grade-validation.service';

/**
 * Wave zero: a grade is born draft, approval is internal, and the family
 * (student + parents) is notified only on publish.
 */
describe('Grade workflow (draft → approve → publish)', () => {
  let service: GradeService;
  let prisma: any;
  let repository: any;
  let validation: any;
  let notifications: any;
  let counters: any;

  const baseGrade = {
    id: 'grade-1',
    schoolId: 'school-1',
    studentId: 'student-1',
    subjectId: 'subject-1',
    classId: 'class-1',
    academicYearId: 'year-1',
    teacherId: 'teacher-1',
    examId: null,
    gradingScaleId: null,
    gradeType: 'Quiz',
    gradeTypeAr: null,
    score: { toNumber: () => 80 },
    maxScore: { toNumber: () => 100 },
    gradeLabel: null,
    gradeLabelAr: null,
    gpaValue: null,
    remarks: null,
    remarksAr: null,
    status: 'draft',
    approvedBy: null,
    approvedAt: null,
    publishedBy: null,
    publishedAt: null,
    rejectionReason: null,
    isLocked: false,
    lockedAt: null,
    lockedBy: null,
    isDeleted: false,
    deletedAt: null,
    deletedBy: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    prisma = {
      $transaction: jest.fn(async (fn: any) =>
        fn({
          grades: {
            findUnique: jest.fn().mockResolvedValue({ status: 'draft' }),
          },
        }),
      ),
      students: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'student-1',
          users: { id: 'student-user-1', fullName: 'Student One' },
        }),
      },
      subjects: {
        findUnique: jest.fn().mockResolvedValue({ name: 'Math' }),
      },
    };
    repository = {
      create: jest.fn(async (data: any) => ({ ...baseGrade, status: data.status })),
      update: jest.fn(async (_id: string, data: any) => ({
        ...baseGrade,
        status: data.status ?? 'published',
        approvedBy: data.approvedBy ?? baseGrade.approvedBy,
        publishedBy: data.publishedBy ?? baseGrade.publishedBy,
      })),
      findById: jest.fn().mockResolvedValue({ ...baseGrade, status: 'published' }),
      updateStatus: jest.fn(async (_id: string, status: string, userId: string) => ({
        ...baseGrade,
        status,
        approvedBy: status === 'approved' ? userId : baseGrade.approvedBy,
        approvedAt: status === 'approved' ? new Date() : null,
        publishedBy: status === 'published' ? userId : null,
        publishedAt: status === 'published' ? new Date() : null,
      })),
    };
    validation = {
      validateCreate: jest.fn().mockResolvedValue(undefined),
      validateUpdate: jest.fn().mockResolvedValue(undefined),
      validateApproval: jest.fn().mockResolvedValue(undefined),
      validatePublish: jest.fn().mockResolvedValue(undefined),
      validateSubmit: jest.fn().mockResolvedValue(undefined),
      validateRejection: jest.fn().mockResolvedValue(undefined),
    };
    notifications = {
      onGradeCreated: jest.fn().mockResolvedValue(undefined),
      onGradeApproved: jest.fn().mockResolvedValue(undefined),
      onGradePublished: jest.fn().mockResolvedValue(undefined),
    };
    counters = {
      incrementCounters: jest.fn().mockResolvedValue(undefined),
      transitionStatus: jest.fn().mockResolvedValue(undefined),
    };

    service = new GradeService(prisma, repository, validation, notifications, counters);
  });

  const createDto: any = {
    studentId: 'student-1',
    subjectId: 'subject-1',
    classId: 'class-1',
    academicYearId: 'year-1',
    teacherId: 'teacher-1',
    gradeType: 'Quiz',
    score: 80,
    maxScore: 100,
  };

  it('creates a grade as draft and sends no notification', async () => {
    const grade = await service.create(createDto, 'teacher-1');

    expect(repository.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'draft' }),
      expect.anything(),
    );
    expect(grade.status).toBe('draft');
    expect(notifications.onGradeCreated).not.toHaveBeenCalled();
    expect(notifications.onGradeApproved).not.toHaveBeenCalled();
    expect(notifications.onGradePublished).not.toHaveBeenCalled();
  });

  it('approving records who/when and still sends no family notification', async () => {
    const grade = await service.approve('grade-1', 'manager-1');

    expect(grade.status).toBe('approved');
    expect(grade.approvedBy).toBe('manager-1');
    expect(grade.approvedAt).toBeInstanceOf(Date);
    expect(notifications.onGradeApproved).not.toHaveBeenCalled();
    expect(notifications.onGradePublished).not.toHaveBeenCalled();
  });

  it('publishing records who/when and sends exactly the publish notification', async () => {
    const grade = await service.publish('grade-1', 'manager-1');
    // publish notification is fire-and-forget; let it settle
    await new Promise((resolve) => setImmediate(resolve));

    expect(grade.status).toBe('published');
    expect(grade.publishedBy).toBe('manager-1');
    expect(grade.publishedAt).toBeInstanceOf(Date);
    expect(notifications.onGradePublished).toHaveBeenCalledTimes(1);
    expect(notifications.onGradePublished).toHaveBeenCalledWith(
      expect.objectContaining({ gradeId: 'grade-1', score: 80, maxScore: 100 }),
    );
    expect(notifications.onGradeCreated).not.toHaveBeenCalled();
    expect(notifications.onGradeApproved).not.toHaveBeenCalled();
  });

  it('editing a published grade sends it back to draft and clears stamps', async () => {
    await service.update('grade-1', { score: 70 } as any);

    expect(repository.update).toHaveBeenCalledWith(
      'grade-1',
      expect.objectContaining({
        status: 'draft',
        approvedBy: null,
        approvedAt: null,
        publishedBy: null,
        publishedAt: null,
      }),
      expect.anything(),
    );
  });
});

describe('GradeValidationService lifecycle rules', () => {
  const makeService = (grade: any) =>
    new GradeValidationService({} as any, { findById: jest.fn().mockResolvedValue(grade) } as any);

  it('allows rejecting a draft grade', async () => {
    const service = makeService({ status: 'draft' });
    await expect(service.validateRejection('g1', 'wrong score')).resolves.toBeUndefined();
  });

  it('refuses to publish a draft grade (approve first)', async () => {
    const service = makeService({ status: 'draft' });
    await expect(service.validatePublish('g1')).rejects.toThrow(/approve it first/);
  });

  it('refuses to publish a rejected grade', async () => {
    const service = makeService({ status: 'rejected' });
    await expect(service.validatePublish('g1')).rejects.toThrow(/Cannot publish/);
  });

  it('allows publishing an approved grade', async () => {
    const service = makeService({ status: 'approved' });
    await expect(service.validatePublish('g1')).resolves.toBeUndefined();
  });

  it('only published grades can be locked', async () => {
    await expect(
      makeService({ status: 'approved', isLocked: false }).validateLock('g1'),
    ).rejects.toThrow(/Only published grades can be locked/);
    await expect(
      makeService({ status: 'published', isLocked: false }).validateLock('g1'),
    ).resolves.toBeUndefined();
  });

  it('status transitions follow draft → pending → approved → published', () => {
    const service = makeService(null);
    expect(() => service.validateStatusTransition('draft', 'published')).toThrow();
    expect(() => service.validateStatusTransition('approved', 'published')).not.toThrow();
    expect(() => service.validateStatusTransition('published', 'approved')).toThrow();
    expect(() => service.validateStatusTransition('rejected', 'published')).toThrow();
  });
});
