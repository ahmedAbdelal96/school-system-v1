import { NotFoundException } from '@nestjs/common';
import { TeacherNotesService } from './teacher-notes.service';

describe('TeacherNotesService', () => {
  let service: TeacherNotesService;
  let prisma: any;
  let logger: any;

  beforeEach(() => {
    prisma = {
      users: {
        findUnique: jest.fn(),
        findMany: jest.fn().mockResolvedValue([]),
      },
      roles: {
        findUnique: jest.fn(),
      },
      teachers: {
        findFirst: jest.fn(),
      },
      students: {
        findFirst: jest.fn(),
      },
      parentStudents: {
        findFirst: jest.fn(),
      },
      teacherNotes: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };

    logger = {
      setContext: jest.fn(),
      log: jest.fn(),
    };

    service = new TeacherNotesService(prisma, logger);
  });

  it('returns only public notes for parents linked to the student in the same school', async () => {
    prisma.users.findUnique.mockResolvedValue({ schoolId: 'school-a', roleId: 'role-parent' });
    prisma.roles.findUnique.mockResolvedValue({ name: 'Parent' });
    prisma.teachers.findFirst.mockResolvedValue(null);
    prisma.students.findFirst.mockResolvedValue({ id: 'student-1', schoolId: 'school-a' });
    prisma.parentStudents.findFirst.mockResolvedValue({ id: 'link-1' });

    await service.getStudentNotes('student-1', 'parent-user-1', 'school-a');

    expect(prisma.teacherNotes.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          studentId: 'student-1',
          schoolId: 'school-a',
          isPrivate: false,
        }),
      }),
    );
  });

  it('maps the actual student code alongside Arabic and English names', () => {
    const result = (service as any).mapToEntity({ id: 'note-1', student: { studentCode: 'ST-000001', users: { fullName: 'Student', nameAr: 'الطالب' } } });
    expect(result).toEqual(expect.objectContaining({ studentCode: 'ST-000001', studentName: 'Student', studentNameAr: 'الطالب' }));
  });

  it('rejects teacher-note access when a teacher targets a student outside their school', async () => {
    prisma.users.findUnique.mockResolvedValue({ schoolId: 'school-a', roleId: 'role-teacher' });
    prisma.roles.findUnique.mockResolvedValue({ name: 'Teacher' });
    prisma.teachers.findFirst.mockResolvedValue({ schoolId: 'school-a' });
    prisma.students.findFirst.mockResolvedValue(null);

    await expect(
      service.getStudentNotes('student-foreign', 'teacher-user-1', 'school-a'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });
});

