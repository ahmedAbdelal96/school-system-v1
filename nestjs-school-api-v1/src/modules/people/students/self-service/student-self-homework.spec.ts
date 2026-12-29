import { NotFoundException } from '@nestjs/common';
import { StudentSelfService } from './student-self.service';

describe('student homework details ownership', () => {
  const prisma = { homework: { findFirst: jest.fn() } };
  const service = new StudentSelfService(prisma as never, {} as never, {} as never, {} as never);
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(service, 'resolveStudent').mockResolvedValue({ id: 'student-a' } as never);
    jest.spyOn(service as any, 'getEnrollmentContext').mockResolvedValue({ classIds: ['class-a'] });
  });
  it('scopes homework and submission to the current school, class and student', async () => {
    prisma.homework.findFirst.mockResolvedValue({ id: 'hw', totalMarks: null, submissions: [] });
    await service.getHomeworkDetailsForUser('user-a', 'school-a', 'hw');
    expect(prisma.homework.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'hw', schoolId: 'school-a', classId: { in: ['class-a'] } },
      include: expect.objectContaining({ submissions: expect.objectContaining({ where: { studentId: 'student-a', schoolId: 'school-a' } }) }),
    }));
  });
  it('does not reveal homework outside the student class or school', async () => {
    prisma.homework.findFirst.mockResolvedValue(null);
    await expect(service.getHomeworkDetailsForUser('user-a', 'school-a', 'other')).rejects.toBeInstanceOf(NotFoundException);
  });
});
