import { ConflictException, ForbiddenException } from '@nestjs/common';
import { StudentPlacementService } from './student-placement.service';

describe('StudentPlacementService', () => {
  const schoolId = 'school-1';
  const yearId = 'year-1';
  const gradeId = 'grade-1';
  const classA = 'class-a';
  const classB = 'class-b';
  const studentId = 'student-1';

  const makeService = (overrides: any = {}) => {
    const enrollment = overrides.enrollment || {
      id: 'enrollment-1',
      studentId,
      schoolId,
      academicYearId: yearId,
      gradeLevelId: gradeId,
      classId: null,
      placementStatus: 'pending',
    };
    const tx: any = {
      $queryRaw: jest.fn().mockResolvedValue([]),
      academicYears: {
        findFirst: jest.fn().mockResolvedValue({
          id: yearId,
          schoolId,
          startDate: new Date('2026-09-01'),
          endDate: new Date('2027-06-30'),
        }),
      },
      gradeLevels: { findFirst: jest.fn().mockResolvedValue({ id: gradeId, schoolId }) },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          id: classA,
          schoolId,
          gradeLevelId: gradeId,
          maxStudents: 2,
          isDeleted: false,
        }),
      },
      studentAcademicYears: {
        findFirst: jest.fn().mockResolvedValue(enrollment),
        findUnique: jest.fn().mockResolvedValue(enrollment),
        findMany: jest.fn().mockResolvedValue([enrollment]),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn().mockResolvedValue(enrollment),
        update: jest.fn().mockImplementation(({ data }: any) => ({ ...enrollment, ...data })),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ id: studentId, status: 'Active' }),
        update: jest.fn().mockResolvedValue({ id: studentId }),
      },
      studentPlacementHistory: { create: jest.fn().mockResolvedValue({ id: 'history-1' }) },
    };
    const prisma: any = {
      ...tx,
      $transaction: jest.fn((callback: any) => callback(tx)),
    };
    Object.assign(prisma, overrides.prisma || {});
    const studentQueryService: any = {
      clearCache: jest.fn(),
      clearAllCache: jest.fn(),
    };
    const classQueryService: any = { clearCache: jest.fn() };
    const auditLogsService: any = { createAuditLog: jest.fn() };
    return {
      service: new StudentPlacementService(
        prisma,
        studentQueryService,
        classQueryService,
        auditLogsService,
      ),
      prisma,
      tx,
      studentQueryService,
      classQueryService,
    };
  };

  const base = { academicYearId: yearId, gradeLevelId: gradeId, studentId };

  it('assigns pending placement and synchronizes enrollment and student summary', async () => {
    const { service, tx } = makeService();

    const result = await service.assign(
      schoolId,
      { ...base, classId: classA, effectiveDate: '2026-09-10' },
      'actor-1',
    );

    expect(result.placementStatus).toBe('assigned');
    expect(tx.studentAcademicYears.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { gradeLevelId: gradeId, classId: classA, placementStatus: 'assigned' },
      }),
    );
    expect(tx.students.update).toHaveBeenCalledWith({
      where: { id: studentId },
      data: { gradeLevelId: gradeId, classId: classA },
    });
    expect(tx.studentPlacementHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          action: 'assign',
          previousClassId: null,
          newClassId: classA,
        }),
      }),
    );
    expect(tx.$queryRaw).toHaveBeenCalled();
    expect(
      tx.$queryRaw.mock.calls.map(([parts]: [TemplateStringsArray]) => parts.join(' ')).join(' '),
    ).toContain('FOR UPDATE');
  });

  it('reads only pending/second-round enrollments without a class assignment', async () => {
    const { service, prisma } = makeService();

    const result = await service.getPending(schoolId, {
      academicYearId: yearId,
      gradeLevelId: gradeId,
      page: 2,
      limit: 25,
    });

    expect(prisma.studentAcademicYears.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          schoolId,
          academicYearId: yearId,
          gradeLevelId: gradeId,
          placementStatus: { in: ['pending', 'second_round'] },
          classId: null,
        }),
        skip: 25,
        take: 25,
      }),
    );
    expect(prisma.studentAcademicYears.count).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.any(Object) }),
    );
    expect(result.meta).toEqual({
      page: 2,
      limit: 25,
      total: 0,
      totalPages: 0,
      hasNextPage: false,
    });
  });

  it('returns an empty enrollment result when the student is not enrolled in the selected year', async () => {
    const { service, prisma } = makeService();
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);

    await expect(service.getEnrollment(schoolId, studentId, yearId)).resolves.toBeNull();
  });

  it('rejects no-op moves and cross-grade classes', async () => {
    const assigned = {
      id: 'enrollment-1',
      studentId,
      schoolId,
      academicYearId: yearId,
      gradeLevelId: gradeId,
      classId: classA,
      placementStatus: 'assigned',
    };
    const noOp = makeService({ enrollment: assigned });
    await expect(
      noOp.service.move(
        schoolId,
        { ...base, classId: classA, effectiveDate: '2026-09-10', reason: 'Correction' },
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);

    const crossGrade = makeService();
    crossGrade.tx.classes.findFirst.mockResolvedValue(null);
    await expect(
      crossGrade.service.assign(schoolId, { ...base, classId: classB }, 'actor-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects capacity overflow and rolls back bulk assignment before updates', async () => {
    const bulk = makeService();
    bulk.tx.studentAcademicYears.findMany.mockResolvedValue([
      {
        id: 'e1',
        studentId: 'student-1',
        schoolId,
        academicYearId: yearId,
        gradeLevelId: gradeId,
        classId: null,
        placementStatus: 'pending',
      },
      {
        id: 'e2',
        studentId: 'student-2',
        schoolId,
        academicYearId: yearId,
        gradeLevelId: gradeId,
        classId: null,
        placementStatus: 'pending',
      },
    ]);
    bulk.tx.studentAcademicYears.count.mockResolvedValue(1);
    bulk.tx.classes.findFirst.mockResolvedValue({
      id: classA,
      schoolId,
      gradeLevelId: gradeId,
      maxStudents: 2,
      isDeleted: false,
    });

    await expect(
      bulk.service.bulkAssign(
        schoolId,
        {
          academicYearId: yearId,
          gradeLevelId: gradeId,
          classId: classA,
          studentIds: ['student-1', 'student-2'],
          effectiveDate: '2026-09-10',
        },
        'actor-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(bulk.tx.studentAcademicYears.update).not.toHaveBeenCalled();
    expect(bulk.tx.students.update).not.toHaveBeenCalled();
  });

  it('requires reason and an in-year effective date for removal', async () => {
    const { service } = makeService({
      enrollment: {
        id: 'enrollment-1',
        studentId,
        schoolId,
        academicYearId: yearId,
        gradeLevelId: gradeId,
        classId: classA,
        placementStatus: 'assigned',
      },
    });
    await expect(
      service.remove(
        schoolId,
        { ...base, effectiveDate: '2025-01-01', reason: 'Moved' },
        'actor-1',
      ),
    ).rejects.toThrow('inside the academic year');
    await expect(
      service.remove(schoolId, { ...base, effectiveDate: '2026-09-10', reason: '' }, 'actor-1'),
    ).rejects.toThrow('Reason is required');
  });

  it('does not overwrite the current projection when assigning a future-year placement', async () => {
    const { service, tx } = makeService();
    tx.academicYears.findFirst.mockResolvedValue({
      id: yearId,
      schoolId,
      status: 'active',
      startDate: new Date('2027-09-01'),
      endDate: new Date('2028-06-30'),
    });

    await service.assign(
      schoolId,
      { ...base, classId: classA, effectiveDate: '2027-09-10' },
      'actor-1',
    );

    expect(tx.studentAcademicYears.update).toHaveBeenCalled();
    expect(tx.students.update).not.toHaveBeenCalled();
  });

  it('preserves inactive operational status on a new academic enrollment', async () => {
    const { service, tx } = makeService();
    tx.academicYears.findFirst.mockResolvedValue({
      id: yearId,
      schoolId,
      status: 'active',
      startDate: new Date('2027-09-01'),
      endDate: new Date('2028-06-30'),
    });
    tx.students.findFirst.mockResolvedValue({ id: studentId, status: 'Inactive' });
    tx.studentAcademicYears.findFirst.mockResolvedValue(null);
    tx.studentAcademicYears.create.mockResolvedValue({
      id: 'enrollment-1',
      studentId,
      status: 'Inactive',
      placementStatus: 'pending',
    });

    const enrollment = await service.enroll(
      schoolId,
      { ...base, effectiveDate: '2027-09-10' },
      'actor-1',
    );

    expect(tx.studentAcademicYears.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ status: 'Inactive' }) }),
    );
    expect(enrollment.status).toBe('Inactive');
    expect(tx.students.update).toHaveBeenCalledWith({
      where: { id: studentId },
      data: { admissionStatus: 'enrolled' },
    });
  });

  it('requires a correction reason before changing a closed academic year', async () => {
    const { service, tx } = makeService();
    tx.academicYears.findFirst.mockResolvedValue({
      id: yearId,
      schoolId,
      status: 'closed',
      startDate: new Date('2025-09-01'),
      endDate: new Date('2026-06-30'),
    });

    await expect(
      service.assign(schoolId, { ...base, classId: classA, effectiveDate: '2026-01-10' }),
    ).rejects.toThrow('read-only');
    expect(tx.studentAcademicYears.update).not.toHaveBeenCalled();
  });
});
