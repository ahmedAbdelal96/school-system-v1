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

  it('resolves a selected historical year for billing without using mutable student columns', async () => {
    const prisma = {
      studentAcademicYears: {
        findMany: jest.fn().mockResolvedValue([
          {
            studentId: 'student-1',
            academicYearId: 'prior-year',
            gradeLevelId: 'prior-grade',
            classId: 'prior-class',
            placementStatus: 'assigned',
            status: 'Active',
            students: { status: 'Active', isDeleted: false },
            gradeLevels: { id: 'prior-grade', name: 'Grade 5', nameAr: null },
            classes: { id: 'prior-class', name: '5-A', nameAr: null },
          },
        ]),
      },
    };
    const service = new StudentCurrentPlacementService(prisma as any);

    const placements = await service.getForStudentsInAcademicYear(
      ['student-1'],
      'school-1',
      'prior-year',
    );

    expect(placements.get('student-1')).toMatchObject({
      academicYearId: 'prior-year',
      gradeLevelId: 'prior-grade',
      classId: 'prior-class',
    });
    expect(prisma.studentAcademicYears.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ academicYearId: 'prior-year', schoolId: 'school-1' }),
      }),
    );
  });
});
