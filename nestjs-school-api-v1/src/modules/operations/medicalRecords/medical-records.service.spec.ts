import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { MedicalRecordsService } from './medical-records.service';

describe('MedicalRecordsService parent-child authorization', () => {
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
  };

  const createPrismaMock = () => ({
    students: {
      findFirst: jest.fn(),
    },
    parentStudents: {
      findFirst: jest.fn(),
    },
    studentHealthProfiles: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    medicalRecords: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      findFirst: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
  });

  it('does not infer chronic conditions or current medication from historical notes', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', users: { fullName: 'Student' } });
    const date = new Date('2025-01-01T00:00:00Z');
    prismaMock.medicalRecords.count.mockResolvedValue(3);
    prismaMock.medicalRecords.findFirst.mockResolvedValue({ date });
    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);
    const summary = await service.getStudentMedicalSummary('student-1', 'school-1');
    expect(summary).toMatchObject({ totalRecords: 3, lastVisitDate: date, chronicConditions: null, currentMedications: null, emergencyInfo: null });
    expect(prismaMock.medicalRecords.count).toHaveBeenCalledWith({ where: { studentId: 'student-1', schoolId: 'school-1' } });
    expect(prismaMock.medicalRecords.findMany).not.toHaveBeenCalled();
  });

  it('reads confirmed blood type/allergies/conditions from the permanent health profile', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue({ id: 'student-1', users: { fullName: 'Student' } });
    prismaMock.medicalRecords.count.mockResolvedValue(1);
    prismaMock.medicalRecords.findFirst.mockResolvedValue(null);
    prismaMock.studentHealthProfiles.findFirst.mockResolvedValue({
      bloodType: 'O+',
      allergies: 'Penicillin',
      chronicConditions: 'Asthma',
      medications: 'Ventolin inhaler',
    });
    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);
    const summary = await service.getStudentMedicalSummary('student-1', 'school-1');
    expect(summary.chronicConditions).toEqual(['Asthma']);
    expect(summary.currentMedications).toEqual(['Ventolin inhaler']);
    expect(summary.emergencyInfo).toEqual({ bloodType: 'O+', allergies: ['Penicillin'] });
    expect(prismaMock.studentHealthProfiles.findFirst).toHaveBeenCalledWith({
      where: { studentId: 'student-1', schoolId: 'school-1' },
    });
  });

  it('does not claim zero emergency cases when emergency data is unavailable', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.medicalRecords.count.mockResolvedValue(0);
    prismaMock.medicalRecords.findMany.mockResolvedValue([]);
    prismaMock.medicalRecords.groupBy.mockResolvedValue([]);
    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);
    expect((await service.getMedicalStats('school-1')).emergencyCases).toBeNull();
  });

  it('allows parent access when linked to child by Students.id', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-profile-1',
      userId: 'student-user-1',
      schoolId: 'school-1',
      isDeleted: false,
    });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });

    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);

    await expect(
      service.assertParentCanAccessChild('parent-user-1', 'student-profile-1', 'school-1'),
    ).resolves.toBe('student-profile-1');

    expect(prismaMock.parentStudents.findFirst).toHaveBeenCalledWith({
      where: {
        parentId: 'parent-user-1',
        studentId: 'student-profile-1',
        schoolId: 'school-1',
      },
      select: { id: true },
    });
  });

  it('resolves child by Students.userId and returns canonical Students.id', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-profile-2',
      userId: 'student-user-2',
      schoolId: 'school-1',
      isDeleted: false,
    });
    prismaMock.parentStudents.findFirst.mockResolvedValue({ id: 'link-2' });

    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);

    await expect(
      service.assertParentCanAccessChild('parent-user-1', 'student-user-2', 'school-1'),
    ).resolves.toBe('student-profile-2');
  });

  it('rejects access when child is not linked to parent', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue({
      id: 'student-profile-3',
      userId: 'student-user-3',
      schoolId: 'school-1',
      isDeleted: false,
    });
    prismaMock.parentStudents.findFirst.mockResolvedValue(null);

    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);

    await expect(
      service.assertParentCanAccessChild('parent-user-1', 'student-profile-3', 'school-1'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects access when student is not found in school scope', async () => {
    const prismaMock = createPrismaMock();
    prismaMock.students.findFirst.mockResolvedValue(null);

    const service = new MedicalRecordsService(prismaMock as any, loggerMock as any);

    await expect(
      service.assertParentCanAccessChild('parent-user-1', 'unknown-student', 'school-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});
