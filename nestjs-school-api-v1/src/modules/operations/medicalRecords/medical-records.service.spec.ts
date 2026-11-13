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
