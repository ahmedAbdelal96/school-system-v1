import { ForbiddenException } from '@nestjs/common';
import { SubjectMaterialValidationService } from './subject-material-validation.service';

describe('SubjectMaterialValidationService.validateTeacherTeachesSubject', () => {
  const schoolId = 'school-1';
  const teacherRecordId = 'teacher-record-1';
  const teacherUserId = 'teacher-user-1';
  const subjectId = 'subject-1';

  function buildService(overrides?: {
    teacher?: { userId: string } | null;
    assignment?: object | null;
  }) {
    const prisma = {
      teachers: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            overrides?.teacher === undefined ? { userId: teacherUserId } : overrides.teacher,
          ),
      },
      teacherSubjects: {
        findFirst: jest
          .fn()
          .mockResolvedValue(
            overrides?.assignment === undefined ? { id: 'assignment-1' } : overrides.assignment,
          ),
      },
    };
    const service = new SubjectMaterialValidationService(prisma as never, {} as never);
    return { service, prisma };
  }

  it('matches the assignment by the teacher user id, scoped to the school', async () => {
    const { service, prisma } = buildService();

    await expect(
      service.validateTeacherTeachesSubject(teacherRecordId, subjectId, schoolId),
    ).resolves.toEqual({ id: 'assignment-1' });

    expect(prisma.teachers.findFirst).toHaveBeenCalledWith({
      where: { id: teacherRecordId, schoolId, isDeleted: false },
      select: { userId: true },
    });
    // TeacherSubjects.teacherId references Users.id, not the Teachers record id.
    expect(prisma.teacherSubjects.findFirst).toHaveBeenCalledWith({
      where: {
        teacherId: teacherUserId,
        subjectId,
        schoolId,
        isActive: true,
        isDeleted: false,
      },
    });
  });

  it('fails closed when the teacher record is not in this school', async () => {
    const { service, prisma } = buildService({ teacher: null });

    await expect(
      service.validateTeacherTeachesSubject(teacherRecordId, subjectId, schoolId),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.teacherSubjects.findFirst).not.toHaveBeenCalled();
  });

  it('fails closed when the subject is not assigned to the teacher', async () => {
    const { service } = buildService({ assignment: null });

    await expect(
      service.validateTeacherTeachesSubject(teacherRecordId, subjectId, schoolId),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
