import { HomeworkReportsService } from './homework-reports.service';

it('includes school-scoped student code and both names in homework summaries', async () => {
  const prisma: any = {
    students: { findMany: jest.fn().mockResolvedValue([{ id: 'student-1', studentCode: 'ST-000001', classId: 'class-1', users: { fullName: 'Student', nameAr: 'الطالب' }, classes: { name: 'A' } }]) },
    homeworkSubmissions: { findMany: jest.fn().mockResolvedValue([]) },
  };
  const service = new HomeworkReportsService(prisma, { setContext: jest.fn() } as any);
  const rows = await (service as any).buildStudentSummaryRows({ schoolId: 'school-1', rows: [{ homeworkId: 'homework-1', classId: 'class-1' }] });
  expect(prisma.students.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ schoolId: 'school-1' }), select: expect.objectContaining({ studentCode: true }) }));
  expect(rows[0]).toEqual(expect.objectContaining({ studentCode: 'ST-000001', studentName: 'Student', studentNameAr: 'الطالب' }));
});
