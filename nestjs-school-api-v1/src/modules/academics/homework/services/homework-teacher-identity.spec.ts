import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HomeworkValidationService } from './homework-validation.service';

describe('homework teacher identity and school', () => {
  const prisma = { teachers: { findFirst: jest.fn() } };
  const homework = { findByIdSimple: jest.fn() };
  const submissions = { findById: jest.fn() };
  const service = new HomeworkValidationService(prisma as never, homework as never, submissions as never);
  beforeEach(() => {
    jest.clearAllMocks();
    prisma.teachers.findFirst.mockResolvedValue({ id: 'teacher-profile', userId: 'teacher-user', schoolId: 'school-a' });
    homework.findByIdSimple.mockResolvedValue({ id: 'homework', teacherId: 'teacher-profile', schoolId: 'school-a', classId: 'class', dueDate: new Date(), totalMarks: new Prisma.Decimal(0) });
    submissions.findById.mockResolvedValue({ id: 'submission', schoolId: 'school-a', homeworkId: 'homework', studentId: 'student', homework: { teacherId: 'teacher-profile', schoolId: 'school-a', totalMarks: new Prisma.Decimal(0) } });
  });
  it('matches teacher profile ownership to the authenticated user and preserves a zero maximum', async () => {
    await expect(service.validateHomeworkOwner('homework', 'teacher-user', 'school-a')).resolves.toBeDefined();
    const result = await service.validateSubmissionForGrading('submission', 'teacher-user', 'school-a');
    expect(result.submission.totalMarks).toBe(0);
    expect(prisma.teachers.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'teacher-user', schoolId: 'school-a', isDeleted: false } }));
  });
  it('rejects a different teacher and a different selected school', async () => {
    prisma.teachers.findFirst.mockResolvedValue({ id: 'other-profile' });
    await expect(service.validateSubmissionForGrading('submission', 'other-user', 'school-a')).rejects.toBeInstanceOf(ForbiddenException);
    await expect(service.validateSubmissionForGrading('submission', 'other-user', 'school-b')).rejects.toBeInstanceOf(NotFoundException);
  });
});
