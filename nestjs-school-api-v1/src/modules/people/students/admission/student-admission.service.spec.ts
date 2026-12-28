import { ForbiddenException } from '@nestjs/common';
import { StudentAdmissionService } from './student-admission.service';

describe('StudentAdmissionService', () => {
  const schoolId = 'school-1';
  const createService = () => {
    const prisma: any = {
      schools: { findUnique: jest.fn() },
      academicYears: { findFirst: jest.fn() },
      gradeLevels: { findFirst: jest.fn() },
      classes: { findFirst: jest.fn() },
      students: {
        findUnique: jest.fn(),
        findFirst: jest.fn(),
        count: jest.fn(),
        update: jest.fn(),
      },
      users: { findUnique: jest.fn() },
      $transaction: jest.fn((callback) => callback(prisma)),
      $queryRaw: jest.fn(),
      roles: { findFirst: jest.fn() },
      studentAcademicYears: { create: jest.fn(), findFirst: jest.fn(), count: jest.fn() },
      parentStudents: { create: jest.fn(), findUnique: jest.fn() },
      parents: { create: jest.fn(), findFirst: jest.fn() },
    };

    // Default mocks for standard transaction
    prisma.roles.findFirst.mockResolvedValue({ id: 'role-1' });
    prisma.users.findUnique.mockResolvedValue(null);
    prisma.students.findUnique.mockResolvedValue(null);
    prisma.students.findFirst.mockResolvedValue(null);

    const walletService: any = { ensureWalletForStudent: jest.fn() };
    const countersService: any = { incrementCounters: jest.fn() };
    return {
      service: new StudentAdmissionService(prisma, walletService, countersService),
      prisma,
      walletService,
      countersService,
    };
  };

  it('Flow A: creates student profile only without enrollment when academic year is omitted', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });

    const createTxUser = jest.fn().mockResolvedValue({ id: 'user-1' });
    const createTxStudent = jest.fn().mockResolvedValue({ id: 'student-1', schoolId });
    prisma.users.create = createTxUser;
    prisma.students.create = createTxStudent;

    const result = await service.create(schoolId, {
      fullName: 'Student Profile Only',
    } as any);

    expect(result.student).toEqual({ id: 'student-1', schoolId });
    expect(result.enrollment).toBeNull();
    expect(prisma.studentAcademicYears.create).not.toHaveBeenCalled();
  });

  it('Flow B: creates enrollment without class and sets placementStatus to pending', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', status: 'active' });
    prisma.gradeLevels.findFirst.mockResolvedValue({ id: 'grade-1' });

    prisma.users.create = jest.fn().mockResolvedValue({ id: 'user-1' });
    prisma.students.create = jest
      .fn()
      .mockResolvedValue({ id: 'student-1', schoolId, gradeLevelId: 'grade-1' });
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);
    prisma.studentAcademicYears.create.mockResolvedValue({
      id: 'say-1',
      studentId: 'student-1',
      academicYearId: 'year-1',
      classId: null,
      placementStatus: 'pending',
    });

    const result = await service.create(schoolId, {
      fullName: 'Student Deferred Class',
      academicYearId: 'year-1',
      gradeLevelId: 'grade-1',
    } as any);

    expect(result.student).toBeDefined();
    expect(result.enrollment.placementStatus).toBe('pending');
    expect(result.enrollment.classId).toBeNull();
    // Capacity count should NOT be executed when classId is null
    expect(prisma.students.count).not.toHaveBeenCalled();
  });

  it('Flow C: creates enrollment with class, runs capacity check, and sets placementStatus to assigned', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', status: 'active' });
    prisma.gradeLevels.findFirst.mockResolvedValue({ id: 'grade-1' });
    prisma.classes.findFirst.mockResolvedValue({ id: 'class-1', maxStudents: 30 });
    prisma.studentAcademicYears.count.mockResolvedValue(10); // Under capacity

    prisma.users.create = jest.fn().mockResolvedValue({ id: 'user-1' });
    prisma.students.create = jest.fn().mockResolvedValue({
      id: 'student-1',
      schoolId,
      gradeLevelId: 'grade-1',
      classId: 'class-1',
    });
    prisma.studentAcademicYears.findFirst.mockResolvedValue(null);
    prisma.studentAcademicYears.create.mockResolvedValue({
      id: 'say-1',
      studentId: 'student-1',
      academicYearId: 'year-1',
      classId: 'class-1',
      placementStatus: 'assigned',
    });

    const result = await service.create(schoolId, {
      fullName: 'Student Placed',
      academicYearId: 'year-1',
      gradeLevelId: 'grade-1',
      classId: 'class-1',
    } as any);

    expect(result.student).toBeDefined();
    expect(result.enrollment.placementStatus).toBe('assigned');
    expect(result.enrollment.classId).toBe('class-1');
    expect(prisma.$queryRaw).toHaveBeenCalled();
    expect(prisma.studentAcademicYears.count).toHaveBeenCalledWith({
      where: { schoolId, academicYearId: 'year-1', classId: 'class-1', placementStatus: 'assigned' },
    });
  });

  it('rejects admission before creating a user when the selected year is full', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', status: 'active' });
    prisma.gradeLevels.findFirst.mockResolvedValue({ id: 'grade-1' });
    prisma.classes.findFirst.mockResolvedValue({ id: 'class-1', maxStudents: 1 });
    prisma.studentAcademicYears.count.mockResolvedValue(1);
    prisma.users.create = jest.fn();
    await expect(service.create(schoolId, {
      fullName: 'Student', academicYearId: 'year-1', gradeLevelId: 'grade-1', classId: 'class-1',
    } as any)).rejects.toThrow('Selected class is at capacity');
    expect(prisma.users.create).not.toHaveBeenCalled();
  });

  it('rejects invalid partial academic combinations (year without grade)', async () => {
    const { service } = createService();
    await expect(
      service.create(schoolId, {
        fullName: 'Student',
        academicYearId: 'year-1',
      } as any),
    ).rejects.toThrow('Grade level is required when academic year is selected');
  });

  it('rejects a whitespace-only student name', async () => {
    const { service } = createService();
    await expect(service.create(schoolId, { fullName: '   ' })).rejects.toThrow('Student name is required');
  });

  it('rejects invalid partial academic combinations (grade without year)', async () => {
    const { service } = createService();
    await expect(
      service.create(schoolId, {
        fullName: 'Student',
        gradeLevelId: 'grade-1',
      } as any),
    ).rejects.toThrow('Academic year is required when grade level is selected');
  });

  it('rejects invalid partial academic combinations (class without year and grade)', async () => {
    const { service } = createService();
    await expect(
      service.create(schoolId, {
        fullName: 'Student',
        classId: 'class-1',
      } as any),
    ).rejects.toThrow('Academic year and grade level are required when class is selected');
  });

  it('rejects class mismatch when class does not belong to grade level', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', status: 'active' });
    prisma.gradeLevels.findFirst.mockResolvedValue({ id: 'grade-1' });
    prisma.classes.findFirst.mockResolvedValue(null); // Not found for this grade

    await expect(
      service.create(schoolId, {
        fullName: 'Student',
        academicYearId: 'year-1',
        gradeLevelId: 'grade-1',
        classId: 'foreign-class',
      } as any),
    ).rejects.toThrow('Class does not belong to the selected grade and school');
  });

  it('rejects duplicate enrollment when student is already enrolled in the academic year', async () => {
    const { service, prisma } = createService();
    prisma.schools.findUnique.mockResolvedValue({ id: schoolId, isDeleted: false });
    prisma.academicYears.findFirst.mockResolvedValue({ id: 'year-1', status: 'active' });
    prisma.gradeLevels.findFirst.mockResolvedValue({ id: 'grade-1' });
    prisma.users.create = jest.fn().mockResolvedValue({ id: 'user-1' });
    prisma.students.create = jest.fn().mockResolvedValue({ id: 'student-1' });
    prisma.studentAcademicYears.findFirst.mockResolvedValue({ id: 'existing-enrollment' });

    await expect(
      service.create(schoolId, {
        fullName: 'Student',
        academicYearId: 'year-1',
        gradeLevelId: 'grade-1',
      } as any),
    ).rejects.toThrow('Student is already enrolled in this academic year');
  });

  it('returns the existing admission for a same-school retry', async () => {
    const { service, prisma } = createService();
    const existing = { id: 'student-1', schoolId, admissionKey: 'retry-1' };
    prisma.students.findUnique.mockResolvedValue(existing);

    await expect(
      service.create(schoolId, { fullName: 'Student', admissionKey: 'retry-1' } as any),
    ).resolves.toEqual({ student: existing, idempotent: true });
  });

  it('rejects an admission key owned by another school', async () => {
    const { service, prisma } = createService();
    prisma.students.findUnique.mockResolvedValue({ id: 'student-2', schoolId: 'school-2' });

    await expect(
      service.create(schoolId, { fullName: 'Student', admissionKey: 'foreign-key' } as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('allows a valid pending-documents to enrolled transition', async () => {
    const { service, prisma } = createService();
    prisma.students.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId,
      admissionStatus: 'pending_documents',
      classId: 'class-1',
      isDeleted: false,
    });
    prisma.students.update.mockResolvedValue({ id: 'student-1', admissionStatus: 'enrolled' });

    await expect(service.updateStatus(schoolId, 'student-1', 'enrolled')).resolves.toEqual({
      id: 'student-1',
      admissionStatus: 'enrolled',
    });
  });
});
