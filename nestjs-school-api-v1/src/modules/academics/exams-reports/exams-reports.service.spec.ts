import { ExamsReportsService } from './exams-reports.service';

describe('ExamsReportsService placement context', () => {
  it('resolves the selected academic-year class instead of the current summary class', async () => {
    const prisma = {
      studentAcademicYears: {
        findFirst: jest.fn().mockResolvedValue({ classId: 'class-old' }),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({ id: 'class-old', name: 'Old Class' }),
      },
    };
    const service = new ExamsReportsService(prisma as any, { setContext: jest.fn() } as any);

    const result = await (service as any).resolveStudentPlacement(
      {
        id: 'student-1',
        classId: 'class-current',
        className: 'Current Class',
      },
      'school-1',
      'year-old',
    );

    expect(result).toEqual({ classId: 'class-old', className: 'Old Class' });
    expect(prisma.studentAcademicYears.findFirst).toHaveBeenCalledWith({
      where: { studentId: 'student-1', schoolId: 'school-1', academicYearId: 'year-old' },
      select: { classId: true },
    });
  });
});
