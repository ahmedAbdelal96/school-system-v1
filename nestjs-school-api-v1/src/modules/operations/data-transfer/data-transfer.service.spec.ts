import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { DataTransferService } from './data-transfer.service';

const SCHOOL = '11111111-1111-4111-8111-111111111111';

function mockPrisma() {
  return {
    students: { findMany: jest.fn().mockResolvedValue([]) },
    users: { findMany: jest.fn().mockResolvedValue([]) },
    gradeLevels: { findMany: jest.fn().mockResolvedValue([]) },
    classes: { findMany: jest.fn().mockResolvedValue([]) },
    teachers: { findMany: jest.fn().mockResolvedValue([]) },
    classAttendance: { findMany: jest.fn().mockResolvedValue([]) },
    feeInvoices: { findMany: jest.fn().mockResolvedValue([]) },
    schoolSettings: { findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Cairo' }) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    grades: { findMany: jest.fn().mockResolvedValue([]) },
    $transaction: jest.fn(async (fn: any) => fn({})),
  } as any;
}

const studentRow = {
  'اسم الطالب': 'أحمد محمد علي',
  'الرقم القومي': '30101011234567',
  'اسم ولي الأمر': 'محمد علي',
  'هاتف ولي الأمر': '01001234567',
};

describe('DataTransferService', () => {
  it('refuses import/export without a school scope', async () => {
    const service = new DataTransferService(mockPrisma());
    await expect(service.preview('students', null, [studentRow])).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    await expect(service.exportData('students', undefined)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('rejects empty and oversized files with Arabic guidance', async () => {
    const service = new DataTransferService(mockPrisma());
    await expect(service.preview('students', SCHOOL, [])).rejects.toBeInstanceOf(
      BadRequestException,
    );
    const huge = Array.from({ length: 2001 }, () => studentRow);
    await expect(service.preview('students', SCHOOL, huge)).rejects.toThrow('قسّم الملف');
  });

  it('marks a student already in this school as duplicate, scoped by schoolId', async () => {
    const prisma = mockPrisma();
    prisma.students.findMany.mockResolvedValue([
      { nationalId: '30101011234567', admissionNumber: null },
    ]);
    const service = new DataTransferService(prisma);
    const result = await service.preview('students', SCHOOL, [studentRow]);
    expect(result.duplicates).toBe(1);
    expect(result.rows[0].errors.join(' ')).toContain('موجود أصلًا في المدرسة');
    const where = prisma.students.findMany.mock.calls[0][0].where;
    expect(where.schoolId).toBe(SCHOOL);
  });

  it('flags unknown grade level by name instead of guessing', async () => {
    const service = new DataTransferService(mockPrisma());
    const result = await service.preview('students', SCHOOL, [
      { ...studentRow, 'الصف الدراسي': 'صف غير موجود' },
    ]);
    expect(result.invalid).toBe(1);
    expect(result.rows[0].errors.join(' ')).toContain('غير موجود في المدرسة');
  });

  it('export queries are always bound to the caller school', async () => {
    const prisma = mockPrisma();
    const service = new DataTransferService(prisma);
    await service.exportData('students', SCHOOL, { classId: 'c1' });
    expect(prisma.students.findMany.mock.calls[0][0].where).toMatchObject({
      schoolId: SCHOOL,
      classId: 'c1',
      isDeleted: false,
    });
    await service.exportData('fees', SCHOOL, { overdueOnly: true });
    const feeWhere = prisma.feeInvoices.findMany.mock.calls[0][0].where;
    expect(feeWhere.schoolId).toBe(SCHOOL);
    expect(feeWhere.id).toEqual({ in: [] });
    await service.exportData('grades', SCHOOL);
    expect(prisma.grades.findMany.mock.calls[0][0].where.schoolId).toBe(SCHOOL);
    await service.exportData('attendance', SCHOOL);
    expect(prisma.classAttendance.findMany.mock.calls[0][0].where.schoolId).toBe(SCHOOL);
  });

  it('fail strategy saves nothing when any row has a problem', async () => {
    const prisma = mockPrisma();
    const service = new DataTransferService(prisma);
    await expect(
      service.commit('students', SCHOOL, 'user-1', [{ 'اسم الطالب': 'x' }], 'fail'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
