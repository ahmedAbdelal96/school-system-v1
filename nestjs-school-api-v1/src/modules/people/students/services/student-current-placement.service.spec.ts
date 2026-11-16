import { StudentCurrentPlacementService } from './student-current-placement.service';

describe('StudentCurrentPlacementService', () => {
  it('resolves the current-year enrollment and never falls back to the student projection', async () => {
    const prisma = {
      studentAcademicYears: {
        findFirst: jest.fn().mockResolvedValue({
          academicYearId: 'current-year',
          gradeLevelId: 'current-grade',
          classId: 'current-class',
          placementStatus: 'assigned',
          status: 'Active',
          students: { status: 'Active', isDeleted: false },
          gradeLevels: { id: 'current-grade', name: 'Grade 6', nameAr: null },
          classes: { id: 'current-class', name: '6-B', nameAr: null },
        }),
      },
    };
    const academicContext = {
      getCurrentYear: jest.fn().mockResolvedValue({ id: 'current-year' }),
    };
    const service = new StudentCurrentPlacementService(prisma as any, academicContext as any);

    await expect(service.getForStudent('student-1', 'school-1')).resolves.toMatchObject({
      academicYearId: 'current-year',
      gradeLevelId: 'current-grade',
      classId: 'current-class',
      placementStatus: 'assigned',
    });
    expect(prisma.studentAcademicYears.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ academicYearId: 'current-year' }),
      }),
    );
  });

  it('returns no placement when the school has no current operational year', async () => {
    const prisma = { studentAcademicYears: { findFirst: jest.fn() } };
    const academicContext = { getCurrentYear: jest.fn().mockResolvedValue(null) };
    const service = new StudentCurrentPlacementService(prisma as any, academicContext as any);

    await expect(service.getForStudent('student-1', 'school-1')).resolves.toBeNull();
    expect(prisma.studentAcademicYears.findFirst).not.toHaveBeenCalled();
  });
});
